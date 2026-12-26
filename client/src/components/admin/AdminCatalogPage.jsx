import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminSidebar from "./AdminSidebar.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { productsApi, uploadsApi } from "../../services/api";

const emptyForm = { name: "", category: "", price: "", stock: "", description: "" };

export default function AdminCatalogPage() {
  const { session } = useAuth();
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState("");
  const [removingId, setRemovingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadStatus, setUploadStatus] = useState(null);
  const [imageAlt, setImageAlt] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (session?.user.role === "admin") {
      productsApi.list().then(setItems).catch((error) => setMessage(error.message));
      uploadsApi.status(session.token).then(setUploadStatus).catch(() => {});
    }
  }, [session]);

  if (!session || session.user.role !== "admin") {
    return (
      <main className="page empty">
        <p className="eyebrow">Admin</p>
        <h1>Admin access required.</h1>
        <Link className="button" to="/">
          Back home <span>→</span>
        </Link>
      </main>
    );
  }

  function startEditing(item) {
    setEditing(item._id || item.id);
    setForm({
      name: item.name,
      category: item.category,
      price: item.price,
      stock: item.stock,
      description: item.description || ""
    });
    setMessage("");
  }

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage("");
    try {
      const updated = await productsApi.update(session.token, editing, {
        ...form,
        price: Number(form.price),
        stock: Number(form.stock)
      });
      setItems((current) =>
        current.map((item) => ((item._id || item.id) === editing ? updated : item))
      );
      setEditing(null);
      setForm(emptyForm);
      setMessage("Product updated successfully.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(id) {
    if (!window.confirm("Delete this product from the catalog?")) return;
    setRemovingId(id);
    setMessage("");
    try {
      await productsApi.remove(session.token, id);
      setItems((current) => current.filter((item) => (item._id || item.id) !== id));
      setMessage("Product deleted successfully.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setRemovingId(null);
    }
  }

  const editingProduct = editing ? items.find((i) => (i._id || i.id) === editing) : null;

  async function handleImageFile(file) {
    if (!file || !editing || uploading) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessage("Only JPEG, PNG, and WebP images are allowed.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setMessage("Image exceeds the 2 MB maximum size.");
      return;
    }
    setUploading(true);
    setMessage("");
    try {
      const result = await uploadsApi.uploadProductImage(session.token, editing, file, {
        alt: imageAlt.trim() || editingProduct?.name || "Product image"
      });
      setItems((current) =>
        current.map((item) => ((item._id || item.id) === editing ? result.product : item))
      );
      setImageAlt("");
      setMessage("Image uploaded successfully.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSetPrimary(imageId) {
    setMessage("");
    try {
      const updated = await uploadsApi.setPrimary(session.token, editing, imageId);
      setItems((current) =>
        current.map((item) => ((item._id || item.id) === editing ? updated : item))
      );
      setMessage("Primary image updated successfully.");
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function handleDeleteImage(imageId) {
    if (!window.confirm("Remove this image from the product?")) return;
    setMessage("");
    try {
      const updated = await uploadsApi.remove(session.token, editing, imageId);
      setItems((current) =>
        current.map((item) => ((item._id || item.id) === editing ? updated : item))
      );
      setMessage("Image removed successfully.");
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <div className="admin-shell">
      <AdminSidebar />
      <main className="page">
        <p className="eyebrow">Catalog management</p>
        <h1>Products.</h1>
        <div className="admin-links">
        <Link className="button" to="/admin">
          Add product <span>→</span>
        </Link>
        <Link className="text-button" to="/admin/analytics">
          Analytics →
        </Link>
        <Link className="text-button" to="/admin/orders">
          Manage orders →
        </Link>
        <Link className="text-button" to="/admin/coupons">
          Coupons →
        </Link>
        <Link className="text-button" to="/admin/reviews">
          Reviews →
        </Link>
        <Link className="text-button" to="/admin/notifications">
          Notifications →
        </Link>
      </div>
      {message && (
        <p className={message.includes("successfully") ? "success-message" : "form-error"}>
          {message}
        </p>
      )}
      {editing && (
        <form className="admin-edit-form" onSubmit={save}>
          <h2>Edit product</h2>
          <label>
            Name
            <input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              required
            />
          </label>
          <label>
            Category
            <input
              value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value })}
              required
            />
          </label>
          <label>
            Price
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={(event) => setForm({ ...form, price: event.target.value })}
              required
            />
          </label>
          <label>
            Stock
            <input
              type="number"
              min="0"
              step="1"
              value={form.stock}
              onChange={(event) => setForm({ ...form, stock: event.target.value })}
              required
            />
          </label>
          <label>
            Description
            <input
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
          </label>
          <button className="button" type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save changes"} <span>→</span>
          </button>
          <button className="text-button" type="button" onClick={() => setEditing(null)}>
            Cancel
          </button>

          <div className="image-manager">
            <h3>Product images</h3>
            <p className="order-reference">
              Storage mode: <strong>{uploadStatus?.mode || "loading"}</strong> · JPEG, PNG, or WebP · Max 2 MB (SVG &amp; executables rejected server-side).
            </p>
            <label>
              Image alt text (accessibility)
              <input
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                placeholder="e.g. Side view of Studio Wireless Headphones"
              />
            </label>
            <div
              className={`upload-dropzone ${dragOver ? "dragover" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleImageFile(e.dataTransfer.files?.[0]);
              }}
            >
              <label className="upload-label">
                <span>{uploading ? "Uploading image…" : "Drop an image here or click to choose file"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Upload product image"
                  disabled={uploading || uploadStatus?.mode === "disabled"}
                  onChange={(e) => {
                    handleImageFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            {editingProduct?.images?.length > 0 && (
              <div className="admin-image-grid">
                {editingProduct.images.map((img) => (
                  <div className={`admin-image-card ${img.isPrimary ? "primary" : ""}`} key={img._id}>
                    <img src={img.url} alt={img.alt || editingProduct.name} loading="lazy" />
                    <div className="admin-image-actions">
                      {img.isPrimary ? (
                        <span className="match-chip">Primary</span>
                      ) : (
                        <button type="button" className="text-button" onClick={() => handleSetPrimary(img._id)}>
                          Set primary
                        </button>
                      )}
                      <button type="button" className="text-button" onClick={() => handleDeleteImage(img._id)}>
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>
      )}
      <div className="cart-list">
        {items.map((item) => {
          const id = item._id || item.id;
          return (
            <div className="cart-row" key={id}>
              <span>
                {item.name} · {item.category} · {item.stock} in stock
              </span>
              <strong>₹{item.price.toLocaleString("en-IN")}</strong>
              <button onClick={() => startEditing(item)}>Edit</button>
              <button onClick={() => remove(id)} disabled={removingId === id}>
                {removingId === id ? "Deleting…" : "Delete"}
              </button>
            </div>
          );
        })}
      </div>
      </main>
    </div>
  );
}
