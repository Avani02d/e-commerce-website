import { useState } from "react";
import { useToast } from "../../context/ToastContext.jsx";
import { uploadsApi } from "../../services/api.js";
import { useAdminApi, useAdminArea, useAdminData } from "./adminHooks.js";
import { newKey } from "./productForm.js";

const TYPES = ["image/jpeg", "image/png", "image/webp"];

const preview = (file) => new Promise((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => resolve("");
  reader.readAsDataURL(file);
});

function move(list, from, to) {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/**
 * Images of a product. An existing product (`product`) is changed at once. For a new one the files
 * wait in `staged` and are uploaded after it has been created.
 */
export default function ImageManager({ product, onProduct, staged, onStaged }) {
  const api = useAdminApi();
  const toast = useToast();
  const { confirm } = useAdminArea();
  const { data: storage } = useAdminData("/uploads/status");
  const [busy, setBusy] = useState("");
  const [over, setOver] = useState(false);
  const [dragged, setDragged] = useState(null);
  const images = product ? (product.images || []).map((i) => ({ key: i._id, url: i.url, alt: i.alt })) : staged;
  const limit = storage?.maxImagesPerProduct || 8;
  const off = storage?.mode === "disabled";

  async function addFiles(files) {
    const room = limit - images.length;
    const good = [...files].filter((file) => {
      const problem = !TYPES.includes(file.type) ? "is not a JPEG, PNG or WebP image" : file.size > (storage?.maxBytes || 2 * 1024 * 1024) ? "is larger than 2 MB" : "";
      if (problem) toast.error(`${file.name} ${problem}`);
      return !problem;
    });
    if (good.length > room) toast.warning(`A product can have ${limit} images. ${room > 0 ? `Only the first ${room} will be added` : "Remove one first"}`);
    const chosen = good.slice(0, Math.max(0, room));
    if (!chosen.length) return;
    if (!product) {
      const added = await Promise.all(chosen.map(async (file) => ({ key: newKey(), file, alt: "", url: await preview(file) })));
      onStaged([...staged, ...added]);
      return;
    }
    let added = 0;
    try {
      for (const file of chosen) {
        setBusy(`Uploading ${added + 1} of ${chosen.length}…`);
        const result = await uploadsApi.uploadProductImage(api.token, product._id, file, { alt: product.name });
        onProduct(result.product);
        added += 1;
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy("");
      if (added) toast.success(added === 1 ? "Image uploaded" : `${added} images uploaded`);
    }
  }

  async function arrange(next, message) {
    if (!product) return onStaged(next);
    setBusy("Saving…");
    try {
      onProduct(await api.send("PUT", `/admin/products/${product._id}/images`, { images: next.map((i) => ({ id: i.key, alt: i.alt })) }));
      if (message) toast.success(message);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy("");
    }
  }

  async function remove(image) {
    if (!product) return onStaged(staged.filter((i) => i.key !== image.key));
    if (!(await confirm({ title: "Remove this image?", body: "The file is deleted unless another product uses it.", action: "Remove", danger: true }))) return;
    setBusy("Removing…");
    try {
      onProduct(await uploadsApi.remove(api.token, product._id, image.key));
      toast.success("Image removed");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy("");
    }
  }

  function setAlt(image, alt) {
    if (alt.trim() === image.alt) return;
    arrange(images.map((i) => (i.key === image.key ? { ...i, alt: alt.trim() } : i)), "Description saved");
  }

  return (
    <div className="admin-images">
      {off ? (
        <p className="admin-note">Uploads are switched off on this server. Set <code>IMAGE_STORAGE_MODE</code> and the Cloudinary keys to add images here.</p>
      ) : (
        <label className={`upload-dropzone ${over ? "dragover" : ""}`}
          onDragOver={(e) => { e.preventDefault(); if (dragged === null) setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); }}>
          <strong>{busy || "Choose images or drop them here"}</strong>
          <span>JPEG, PNG or WebP, up to 2 MB each. {images.length} of {limit} used.</span>
          <input type="file" className="sr-only" accept={TYPES.join(",")} multiple aria-label="Upload product images" disabled={Boolean(busy) || images.length >= limit}
            onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
        </label>
      )}
      {images.length > 0 && (
        <ol className="admin-image-list">
          {images.map((image, i) => (
            <li key={image.key} draggable={!busy} className={dragged === i ? "is-dragged" : undefined}
              onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", image.key); setDragged(i); }} onDragEnd={() => setDragged(null)}
              onDragOver={(e) => { if (dragged !== null) e.preventDefault(); }}
              onDrop={(e) => { if (dragged === null) return; e.preventDefault(); e.stopPropagation(); if (dragged !== i) arrange(move(images, dragged, i), "Order saved"); setDragged(null); }}>
              <div className="admin-image-frame"><img src={image.url} alt={image.alt || `Image ${i + 1}`} />{i === 0 && <span>Main image</span>}</div>
              <input defaultValue={image.alt} key={`${image.key}:${image.alt}`} maxLength={160} placeholder="Describe the image" aria-label={`Description of image ${i + 1}`} disabled={Boolean(busy)}
                onBlur={(e) => setAlt(image, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} />
              <div>
                <button type="button" className="text-button" disabled={Boolean(busy) || i === 0} onClick={() => arrange(move(images, i, i - 1), "Order saved")} aria-label={`Move image ${i + 1} earlier`}>Earlier</button>
                <button type="button" className="text-button" disabled={Boolean(busy) || i === images.length - 1} onClick={() => arrange(move(images, i, i + 1), "Order saved")} aria-label={`Move image ${i + 1} later`}>Later</button>
                <button type="button" className="text-button is-danger" disabled={Boolean(busy)} onClick={() => remove(image)} aria-label={`Remove image ${i + 1}`}>Remove</button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
