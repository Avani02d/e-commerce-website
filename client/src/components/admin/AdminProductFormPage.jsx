import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useToast } from "../../context/ToastContext.jsx";
import { uploadsApi } from "../../services/api.js";
import { useAdminApi, useAdminArea, useAdminData } from "./adminHooks.js";
import { asDateTime, plural, rupees } from "./format.js";
import ImageManager from "./ImageManager.jsx";
import { blankVariant, changedFields, findErrors, newKey, toForm, toPayload } from "./productForm.js";
import { Failed, Field, Loading, PageHead, Status } from "./ui.jsx";

const STATUSES = [["active", "Active: on sale in the shop"], ["draft", "Draft: only visible here"], ["archived", "Archived: no longer sold"]];

function Section({ title, note, children }) {
  return <section className="admin-section"><div><h2>{title}</h2>{note && <p>{note}</p>}</div><div className="admin-fields">{children}</div></section>;
}

export default function AdminProductFormPage() {
  const { id } = useParams();
  const { data: options } = useAdminData("/admin/products/options");
  const product = useAdminData(id ? `/admin/products/${id}` : "/admin/products/options");
  if (product.error && !product.data) return <><PageHead title="Product" back={{ to: "/admin/catalog", label: "Products" }} /><Failed message={product.error} onRetry={product.reload} /></>;
  if (!options || !product.data || (id && product.data._id !== id)) return <Loading label="Loading product" />;
  return <ProductForm key={id || "new"} product={id ? product.data : null} onProduct={product.setData} options={options} />;
}

function ProductForm({ product, onProduct, options }) {
  const api = useAdminApi();
  const toast = useToast();
  const navigate = useNavigate();
  const { confirm, refreshTodo } = useAdminArea();
  const [form, setForm] = useState(() => toForm(product || {}));
  const [saved, setSaved] = useState(form);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);
  const [staged, setStaged] = useState([]);
  const formRef = useRef(null);

  const family = options.families.find((f) => f.key === form.family);
  const payload = useMemo(() => toPayload(form, family?.attributes), [form, family]);
  const before = useMemo(() => toPayload(saved, options.families.find((f) => f.key === saved.family)?.attributes), [saved, options]);
  const changes = changedFields(before, payload);
  const dirty = Object.keys(changes).length > 0 || staged.length > 0;

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function set(patch) {
    setForm((current) => ({ ...current, ...patch }));
    // A field that is being corrected no longer shows its old error.
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !(key.split(".")[0] in patch))));
  }
  const input = (field, props = {}) => (aria) => <input {...aria} name={field} value={form[field]} onChange={(e) => set({ [field]: e.target.value })} {...props} />;
  const row = (field, index, patch) => set({ [field]: form[field].map((item, i) => (i === index ? { ...item, ...patch } : item)) });
  const drop = (field, index) => set({ [field]: form[field].filter((_, i) => i !== index) });

  function showErrors(found) {
    setErrors(found);
    requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
  }

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    setFailure("");
    const found = findErrors(form, family?.attributes);
    if (Object.keys(found).length) {
      setFailure(`Check ${plural(Object.keys(found).length, "field")} before saving.`);
      return showErrors(found);
    }
    setErrors({});
    setSaving(true);
    try {
      if (product) {
        const next = await api.send("PUT", `/products/${product._id}`, changes);
        const fresh = toForm(next);
        setForm(fresh);
        setSaved(fresh);
        onProduct(next);
        toast.success("Product updated");
      } else {
        const created = await api.send("POST", "/products", payload);
        let failed = 0;
        for (const image of staged) {
          await uploadsApi.uploadProductImage(api.token, created._id, image.file, { alt: image.alt || created.name }).catch((error) => {
            failed += 1;
            toast.error(`${image.file.name}: ${error.message}`);
          });
        }
        toast.success(failed ? `Product created without ${plural(failed, "image")}` : "Product created");
        navigate(`/admin/catalog/${created._id}`, { replace: true });
      }
      refreshTodo();
    } catch (error) {
      setFailure(error.message);
      showErrors(error.errors || {});
    } finally {
      setSaving(false);
    }
  }

  async function act(work) {
    setSaving(true);
    try {
      await work();
      refreshTodo();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }
  async function duplicate() {
    if (dirty && !(await confirm({ title: "Leave without saving?", body: "The copy is made from the saved product. Your unsaved changes will be lost.", action: "Duplicate anyway" }))) return;
    act(async () => {
      const copy = await api.send("POST", `/admin/products/${product._id}/duplicate`);
      toast.success(`Created the draft ${copy.name}`);
      navigate(`/admin/catalog/${copy._id}`);
    });
  }
  async function remove() {
    if (!(await confirm({ title: `Delete ${product.name}?`, danger: true, action: "Delete", body: "Its images, reviews and stock are deleted too. This cannot be undone. Archive it instead to only take it off sale." }))) return;
    act(async () => {
      await api.send("DELETE", `/products/${product._id}`);
      toast.success(`${product.name} deleted`);
      navigate("/admin/catalog", { replace: true });
    });
  }
  async function leave(event) {
    if (!dirty) return;
    event.preventDefault();
    if (await confirm({ title: "Leave without saving?", body: "Your changes will be lost.", action: "Leave", danger: true })) navigate("/admin/catalog");
  }

  function addOption() {
    // The first option takes over what the product had, so nothing has to be typed twice.
    const first = form.variants.length ? {} : { colour: form.colour, price: form.price, stock: form.stock || "0" };
    set({ variants: [...form.variants, { ...blankVariant(), price: form.variants.at(-1)?.price || "", ...first }] });
  }

  return (
    <>
      <PageHead title={product ? product.name : "Add product"} back={{ to: "/admin/catalog", label: "Products" }}
        note={product && <><Status value={product.status} /> Last changed {asDateTime(product.updatedAt)}</>}>
        {product && product.status === "active" && <Link className="button-secondary" to={`/products/${product._id}`}>View in shop</Link>}
        {product && <button type="button" className="button-secondary" onClick={duplicate} disabled={saving}>Duplicate</button>}
        {product && <button type="button" className="button-secondary is-danger" onClick={remove} disabled={saving}>Delete</button>}
      </PageHead>

      <form ref={formRef} className="admin-form" onSubmit={save} noValidate>
        <Section title="Basics">
          <Field label="Name" error={errors.name} wide>{input("name", { maxLength: 160, required: true })}</Field>
          <Field label="Category" error={errors.category}>{input("category", { maxLength: 80, list: "categories", required: true })}</Field>
          <Field label="Subcategory" error={errors.subcategory} optional>{input("subcategory", { maxLength: 80, list: "subcategories" })}</Field>
          <Field label="Brand" error={errors.brand} optional>{input("brand", { maxLength: 80, list: "brands" })}</Field>
          <Field label="Colour" error={errors.colour} optional>{input("colour", { maxLength: 40, list: "colours" })}</Field>
          <Field label="Short description" error={errors.shortDescription} hint={`${form.shortDescription.length} of 160 characters`} optional wide>{input("shortDescription", { maxLength: 160 })}</Field>
          <Field label="Description" error={errors.description} optional wide>{(aria) => <textarea {...aria} rows={5} maxLength={2000} value={form.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
          <Field label="Status" error={errors.status} wide>{(aria) => <select {...aria} value={form.status} onChange={(e) => set({ status: e.target.value })}>{STATUSES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>}</Field>
          {["categories", "subcategories", "brands", "colours"].map((name) => <datalist key={name} id={name}>{options[name].map((v) => <option key={v} value={v} />)}</datalist>)}
        </Section>

        <Section title="Images" note={product ? "Changes here are saved at once. The first image is the main one." : "Uploaded when you create the product. The first image is the main one."}>
          <ImageManager product={product} onProduct={onProduct} staged={staged} onStaged={setStaged} />
        </Section>

        <Section title="Price and stock" note="Add options when a product comes in several colours or sizes. Each option has its own price and stock.">
          {!form.variants.length && <>
            <Field label="Price (₹)" error={errors.price}>{input("price", { type: "number", min: 0, step: "0.01", inputMode: "decimal", required: true })}</Field>
            <Field label="Stock" error={errors.stock}>{input("stock", { type: "number", min: 0, step: 1, inputMode: "numeric", required: true })}</Field>
          </>}
          <Field label="SKU" error={errors.sku} optional>{input("sku", { maxLength: 40, autoCapitalize: "characters" })}</Field>
          <Field label="Low-stock level" error={errors.lowStockThreshold} hint="You are alerted at this number. 10 if empty." optional>{input("lowStockThreshold", { type: "number", min: 0, step: 1, inputMode: "numeric" })}</Field>
          <div className="admin-field is-wide">
            {form.variants.length > 0 && <>
              <p className="admin-hint">{plural(form.variants.length, "option")}, {plural(form.variants.reduce((n, v) => n + (Number(v.stock) || 0), 0), "piece")} in stock, from {rupees(Math.min(...form.variants.map((v) => Number(v.price) || 0)))}</p>
              <ul className="admin-variants">
                {form.variants.map((v, i) => (
                  <li key={v.key}>
                    {[["name", "Name", { maxLength: 80, placeholder: [v.colour, v.size].filter(Boolean).join(" / ") || "Black / M" }], ["colour", "Colour", { maxLength: 40 }], ["size", "Size", { maxLength: 40 }], ["sku", "SKU", { maxLength: 40 }],
                      ["price", "Price (₹)", { type: "number", min: 0, step: "0.01", inputMode: "decimal" }], ["stock", "Stock", { type: "number", min: 0, step: 1, inputMode: "numeric" }]].map(([field, name, props]) => (
                      <label key={field}><span>{name}</span>
                        <input {...props} value={v[field]} onChange={(e) => row("variants", i, { [field]: e.target.value })} aria-label={`Option ${i + 1} ${name}`}
                          aria-invalid={errors[`variants.${i}.${field}`] ? true : undefined} aria-describedby={errors[`variants.${i}.${field}`] ? `variant-${i}-${field}` : undefined} />
                        {errors[`variants.${i}.${field}`] && <small id={`variant-${i}-${field}`} className="form-error-inline">{errors[`variants.${i}.${field}`]}</small>}
                      </label>
                    ))}
                    <button type="button" className="text-button is-danger" onClick={() => drop("variants", i)} aria-label={`Remove option ${i + 1}`}>Remove</button>
                  </li>
                ))}
              </ul>
            </>}
            {errors.variants && <p className="form-error-inline">{errors.variants}</p>}
            <button type="button" className="button-secondary" onClick={addOption} disabled={form.variants.length >= 50}>Add option</button>
          </div>
        </Section>

        <Section title="Comparison values" note="Shoppers compare products of one family by these.">
          <Field label="Product family" error={errors.family} wide>{(aria) => (
            <select {...aria} value={form.family} onChange={(e) => set({ family: e.target.value })}>
              <option value="">No family</option>
              {options.families.map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}
            </select>
          )}</Field>
          {family && Object.entries(family.attributes).map(([key, def]) => (
            <Field key={key} label={def.unit ? `${def.label} (${def.unit})` : def.label} error={errors[`attributes.${key}`]} optional>{(aria) => {
              const props = { ...aria, value: form.attributes[key] ?? "", onChange: (e) => set({ attributes: { ...form.attributes, [key]: e.target.value } }) };
              return def.type === "boolean"
                ? <select {...props}><option value="">Not listed</option><option value="true">Yes</option><option value="false">No</option></select>
                : <input {...props} {...(def.type === "number" ? { type: "number", min: 0, step: "any", inputMode: "decimal" } : { maxLength: 160 })} />;
            }}</Field>
          ))}
          {errors.attributes && <p className="form-error-inline">{errors.attributes}</p>}
        </Section>

        <Section title="Details">
          <Field label="Features" error={errors.features} hint="One per line, up to 15." optional wide>{(aria) => <textarea {...aria} rows={4} value={form.features} onChange={(e) => set({ features: e.target.value })} />}</Field>
          <Field label="Tags" error={errors.tags} hint="Separate them with commas. Shoppers find the product by these words." optional wide>{input("tags")}</Field>
          <div className="admin-field is-wide">
            <span className="admin-label">Other specifications <span>(optional)</span></span>
            {form.specs.length > 0 && (
              <ul className="admin-specs">
                {form.specs.map((spec, i) => (
                  <li key={spec.key}>
                    <input value={spec.name} maxLength={60} placeholder="Name" aria-label={`Specification ${i + 1} name`} aria-invalid={errors[`specs.${i}`] ? true : undefined} onChange={(e) => row("specs", i, { name: e.target.value })} />
                    <input value={spec.value} maxLength={160} placeholder="Value" aria-label={`Specification ${i + 1} value`} onChange={(e) => row("specs", i, { value: e.target.value })} />
                    <button type="button" className="text-button is-danger" onClick={() => drop("specs", i)} aria-label={`Remove specification ${i + 1}`}>Remove</button>
                    {errors[`specs.${i}`] && <small className="form-error-inline">{errors[`specs.${i}`]}</small>}
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="button-secondary" disabled={form.specs.length >= 20} onClick={() => set({ specs: [...form.specs, { key: newKey(), name: "", value: "" }] })}>Add specification</button>
          </div>
        </Section>

        <div className="admin-savebar">
          <div role="alert">{failure && <p className="form-error">{failure}</p>}</div>
          <Link className="button-secondary" to="/admin/catalog" onClick={leave}>{dirty ? "Cancel" : "Back"}</Link>
          <button type="submit" className="button" disabled={saving || (product && !dirty)}>{saving ? "Saving…" : product ? "Save changes" : "Create product"}</button>
        </div>
      </form>
    </>
  );
}
