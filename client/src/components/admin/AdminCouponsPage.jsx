import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useToast } from "../../context/ToastContext.jsx";
import { useAdminApi, useAdminArea, useAdminData, useFilters } from "./adminHooks.js";
import { asUtcDate, count, paise } from "./format.js";
import { Dialog, Empty, Field, ListBody, PageHead, SearchBox, Status, Views } from "./ui.jsx";

const DEFAULTS = { q: "", state: "" };
const PER_PAGE = 20;
const VIEWS = [["", "All"], ["active", "Active"], ["scheduled", "Scheduled"], ["disabled", "Disabled"], ["expired", "Expired"], ["used-up", "Used up"]];

function stateOf(c) {
  const now = Date.now();
  if (new Date(c.expiresAt).getTime() <= now) return "expired";
  if (!c.isActive) return "disabled";
  if (c.totalUsageLimit && c.usedCount >= c.totalUsageLimit) return "used-up";
  return c.startsAt && new Date(c.startsAt).getTime() > now ? "scheduled" : "active";
}
const worth = (c) => (c.discountType === "percentage" ? `${c.value}% off` : `${paise(c.value)} off`);
const dayOf = (value) => new Date(value).toISOString().slice(0, 10);
const inRupees = (value) => (value === null || value === undefined ? "" : String(value / 100));
const DAY = 86400_000;

function toForm(c) {
  return {
    code: c?.code || "", description: c?.description || "", discountType: c?.discountType || "percentage",
    value: c ? (c.discountType === "fixed" ? inRupees(c.value) : String(c.value)) : "10",
    minOrder: c?.minOrderAmount ? inRupees(c.minOrderAmount) : "", maxDiscount: inRupees(c?.maxDiscountAmount),
    startsAt: dayOf(c?.startsAt || Date.now()), expiresAt: dayOf(c?.expiresAt || Date.now() + 30 * DAY),
    totalUsageLimit: c?.totalUsageLimit ? String(c.totalUsageLimit) : "", perUserUsageLimit: String(c?.perUserUsageLimit || 1),
    categories: c?.applicableCategories || [], products: c?.products || []
  };
}

function findErrors(form) {
  const errors = {};
  const value = Number(form.value);
  const whole = (text) => /^[1-9]\d*$/.test(text.trim());
  if (!/^[A-Z0-9_-]{3,32}$/.test(form.code.trim())) errors.code = "Use 3 to 32 letters, numbers, dashes or underscores";
  if (!(value >= 1)) errors.value = "Enter 1 or more";
  else if (form.discountType === "percentage" && value > 100) errors.value = "A percentage cannot be more than 100";
  if (form.minOrder.trim() && !(Number(form.minOrder) >= 0)) errors.minOrder = "Enter an amount of 0 or more";
  if (form.maxDiscount.trim() && !(Number(form.maxDiscount) > 0)) errors.maxDiscount = "Enter an amount above 0";
  if (!form.startsAt) errors.startsAt = "Choose a day";
  if (!form.expiresAt) errors.expiresAt = "Choose a day";
  else if (form.startsAt && form.expiresAt < form.startsAt) errors.expiresAt = "This is before the first day";
  if (form.totalUsageLimit.trim() && !whole(form.totalUsageLimit)) errors.totalUsageLimit = "Enter a whole number, or leave this empty";
  if (!whole(form.perUserUsageLimit)) errors.perUserUsageLimit = "Enter a whole number of 1 or more";
  return errors;
}

const toPaise = (text) => Math.round(Number(text) * 100);
function toPayload(form) {
  return {
    code: form.code.trim(), description: form.description.trim(), discountType: form.discountType,
    value: form.discountType === "fixed" ? toPaise(form.value) : Number(form.value),
    minOrderAmount: form.minOrder.trim() ? toPaise(form.minOrder) : 0, maxDiscountAmount: form.maxDiscount.trim() ? toPaise(form.maxDiscount) : null,
    startsAt: `${form.startsAt}T00:00:00.000Z`, expiresAt: `${form.expiresAt}T23:59:59.000Z`,
    totalUsageLimit: form.totalUsageLimit.trim() ? Number(form.totalUsageLimit) : null, perUserUsageLimit: Number(form.perUserUsageLimit),
    applicableCategories: form.categories, applicableProducts: form.products.map((p) => p._id)
  };
}

function ProductPicker({ chosen, onChange }) {
  const [q, setQ] = useState("");
  const { data } = useAdminData("/admin/products", { q, limit: 6, sort: "name" });
  const found = q ? (data?.items || []).filter((p) => !chosen.some((c) => c._id === p._id)) : [];
  return (
    <div className="admin-field is-wide" onKeyDown={(e) => { if (e.key === "Enter" && e.target.type === "search") e.preventDefault(); }}>
      <span className="admin-label">Only for these products <span>(optional)</span></span>
      {chosen.length > 0 && <ul className="admin-chips">{chosen.map((p) => <li key={p._id}><button type="button" onClick={() => onChange(chosen.filter((c) => c._id !== p._id))} aria-label={`Remove ${p.name}`}>{p.name} ×</button></li>)}</ul>}
      <p className="admin-hint">With categories and products, the coupon covers both.</p>
      <SearchBox label="Find a product to add" value={q} onChange={setQ} />
      {q && data && <ul className="admin-chips">{found.map((p) => <li key={p._id}><button type="button" onClick={() => onChange([...chosen, { _id: p._id, name: p.name }])} aria-label={`Add ${p.name}`}>+ {p.name}</button></li>)}{!found.length && <li className="admin-hint">No other product matches</li>}</ul>}
    </div>
  );
}

function CouponDialog({ coupon, open, onClose, onDone }) {
  const api = useAdminApi();
  const toast = useToast();
  const { data: options } = useAdminData("/admin/products/options");
  const [form, setForm] = useState(() => toForm(coupon));
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch) => {
    setForm({ ...form, ...patch });
    setErrors(Object.fromEntries(Object.entries(errors).filter(([key]) => !(key in patch))));
  };
  const input = (field, props) => (aria) => <input {...aria} value={form[field]} onChange={(e) => set({ [field]: e.target.value })} {...props} />;
  const percent = form.discountType === "percentage";
  const categories = [...new Set([...(options?.categories || []), ...form.categories])];

  async function submit(event) {
    event.preventDefault();
    const found = findErrors(form);
    setErrors(found);
    setFailure("");
    if (Object.keys(found).length) {
      const target = event.currentTarget;
      requestAnimationFrame(() => target.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    setBusy(true);
    try {
      const payload = toPayload(form);
      if (coupon) {
        // Only what was edited: a product that has been deleted meanwhile must not turn into "every product".
        const before = toPayload(toForm(coupon));
        const changes = Object.fromEntries(Object.entries(payload).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key])));
        await api.send("PUT", `/coupons/admin/${coupon._id}`, changes);
      } else await api.send("POST", "/coupons/admin", payload);
      toast.success(coupon ? `${payload.code} updated` : `${payload.code} created`);
      onDone();
      onClose();
    } catch (error) {
      setFailure(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} title={coupon ? `Edit ${coupon.code}` : "Create coupon"} onClose={onClose}>
      <form className="admin-coupon" onSubmit={submit} noValidate>
        <div className="admin-fields">
          <Field label="Code" error={errors.code}>{(aria) => <input {...aria} value={form.code} maxLength={32} placeholder="SAVE10" autoComplete="off" onChange={(e) => set({ code: e.target.value.toUpperCase() })} />}</Field>
          <Field label="Description" optional>{input("description", { maxLength: 240 })}</Field>
          <Field label="Discount">{(aria) => <select {...aria} value={form.discountType} onChange={(e) => set({ discountType: e.target.value, value: "", ...(e.target.value === "fixed" ? { maxDiscount: "" } : {}) })}><option value="percentage">Percentage</option><option value="fixed">Fixed amount</option></select>}</Field>
          <Field label={percent ? "Percent off" : "Rupees off"} error={errors.value}>{input("value", { type: "number", min: 1, max: percent ? 100 : undefined, step: "any", inputMode: "decimal" })}</Field>
          <Field label="Minimum order (₹)" error={errors.minOrder} optional>{input("minOrder", { type: "number", min: 0, step: "any", inputMode: "decimal" })}</Field>
          {percent && <Field label="Largest discount (₹)" error={errors.maxDiscount} optional>{input("maxDiscount", { type: "number", min: 0, step: "any", inputMode: "decimal" })}</Field>}
          <Field label="First day" error={errors.startsAt}>{input("startsAt", { type: "date" })}</Field>
          <Field label="Last day" error={errors.expiresAt} hint="Days start and end at midnight UTC.">{input("expiresAt", { type: "date" })}</Field>
          <Field label="Uses in total" error={errors.totalUsageLimit} hint="No limit if empty." optional>{input("totalUsageLimit", { type: "number", min: 1, step: 1, inputMode: "numeric" })}</Field>
          <Field label="Uses per customer" error={errors.perUserUsageLimit}>{input("perUserUsageLimit", { type: "number", min: 1, step: 1, inputMode: "numeric" })}</Field>
          <div className="admin-field is-wide" role="group" aria-label="Only for these categories">
            <span className="admin-label">Only for these categories <span>(optional)</span></span>
            <div className="admin-checks">{categories.map((c) => <label key={c}><input type="checkbox" checked={form.categories.includes(c)} onChange={() => set({ categories: form.categories.includes(c) ? form.categories.filter((x) => x !== c) : [...form.categories, c] })} /> {c}</label>)}</div>
          </div>
          <ProductPicker chosen={form.products} onChange={(products) => set({ products })} />
        </div>
        <div role="alert">{failure && <p className="form-error">{failure}</p>}</div>
        <div className="admin-dialog-actions">
          <button type="button" className="button-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="button" disabled={busy}>{busy ? "Saving…" : coupon ? "Save coupon" : "Create coupon"}</button>
        </div>
      </form>
    </Dialog>
  );
}

export default function AdminCouponsPage() {
  const api = useAdminApi();
  const toast = useToast();
  const { confirm } = useAdminArea();
  const [params] = useSearchParams();
  const { values, set, active, clear } = useFilters(DEFAULTS);
  const all = useAdminData("/coupons/admin");
  const [editing, setEditing] = useState(() => (params.get("new") ? { id: 1, open: true } : { id: 0 }));
  const [busy, setBusy] = useState("");
  const edit = (coupon) => setEditing((current) => ({ id: current.id + 1, open: true, coupon }));

  // The shop has few coupons, so they are loaded at once and filtered here.
  const matching = (all.data || []).filter((c) => `${c.code} ${c.description || ""}`.toLowerCase().includes(values.q.toLowerCase()));
  const listed = matching.filter((c) => !values.state || stateOf(c) === values.state);
  const totalPages = Math.max(1, Math.ceil(listed.length / PER_PAGE));
  const page = Math.min(totalPages, Math.max(1, Number.parseInt(values.page, 10) || 1));
  const list = { ...all, data: all.data && { items: listed.slice((page - 1) * PER_PAGE, page * PER_PAGE), pagination: { page, limit: PER_PAGE, total: listed.length, totalPages } } };
  const counts = { all: matching.length, ...Object.fromEntries(VIEWS.slice(1).map(([key]) => [key, matching.filter((c) => stateOf(c) === key).length])) };

  async function act(coupon, work, done) {
    setBusy(coupon._id);
    try {
      await work();
      toast.success(`${coupon.code} ${done}`);
      await all.reload();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy("");
    }
  }
  const toggle = (c) => act(c, () => api.send("PATCH", `/coupons/admin/${c._id}/toggle`, { isActive: !c.isActive }), c.isActive ? "disabled" : "enabled");
  async function remove(c) {
    if (await confirm({ title: `Delete ${c.code}?`, body: "This cannot be undone.", action: "Delete", danger: true })) act(c, () => api.send("DELETE", `/coupons/admin/${c._id}`), "deleted");
  }

  const columns = [
    { key: "code", head: "Code", main: true, cell: (c) => <div><strong>{c.code}</strong><small>{c.description || worth(c)}</small></div> },
    { key: "state", head: "State", cell: (c) => <Status value={stateOf(c)}>{stateOf(c) === "used-up" ? "Used up" : undefined}</Status> },
    { key: "worth", head: "Discount", cell: (c) => <span>{worth(c)}{c.minOrderAmount > 0 && <small> from {paise(c.minOrderAmount)}</small>}</span> },
    { key: "for", head: "Valid for", cell: (c) => [c.applicableCategories?.join(", "), c.applicableProducts?.length && `${count(c.applicableProducts.length)} chosen products`].filter(Boolean).join(", ") || "Everything" },
    { key: "days", head: "Days", cell: (c) => `${asUtcDate(c.startsAt)} to ${asUtcDate(c.expiresAt)}` },
    { key: "used", head: "Used", align: "end", cell: (c) => `${count(c.usedCount)}${c.totalUsageLimit ? ` of ${count(c.totalUsageLimit)}` : ""}` },
    { key: "actions", head: "Actions", hideHead: true, align: "end", cell: (c) => (
      <div className="admin-row-actions">
        <button type="button" className="text-button" onClick={() => edit(c)} aria-label={`Edit ${c.code}`}>Edit</button>
        <button type="button" className="text-button" disabled={busy === c._id} onClick={() => toggle(c)} aria-label={`${c.isActive ? "Disable" : "Enable"} ${c.code}`}>{c.isActive ? "Disable" : "Enable"}</button>
        {c.usedCount < 1 && <button type="button" className="text-button is-danger" disabled={busy === c._id} onClick={() => remove(c)} aria-label={`Delete ${c.code}`}>Delete</button>}
      </div>
    ) }
  ];
  return (
    <>
      <PageHead title="Coupons"><button type="button" className="button" onClick={() => edit()}>Create coupon</button></PageHead>
      <Views label="Coupon state" value={values.state} onChange={(state) => set({ state })} views={VIEWS} counts={all.data && counts} />
      <div className="admin-filters">
        <SearchBox label="Search code or description" value={values.q} onChange={(q) => set({ q })} />
        {active && <button type="button" className="text-button" onClick={clear}>Clear filters</button>}
      </div>
      <ListBody list={list} noun="coupons" caption="Coupons" columns={columns} rowKey={(c) => c._id} filtered={active} onClear={clear} onPage={(p) => set({ page: p })}
        empty={<Empty title="No coupons yet"><p>Customers enter a coupon code at checkout to get a discount.</p></Empty>} />
      {editing.id > 0 && <CouponDialog key={editing.id} coupon={editing.coupon} open={editing.open} onClose={() => setEditing((c) => ({ ...c, open: false }))} onDone={all.reload} />}
    </>
  );
}
