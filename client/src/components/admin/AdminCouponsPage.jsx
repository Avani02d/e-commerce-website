import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminSidebar from "./AdminSidebar.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { couponsApi } from "../../services/api";

const initialForm = {
  code: "",
  description: "",
  discountType: "percentage",
  value: "10",
  minOrderRupees: "0",
  maxDiscountRupees: "",
  expiresAt: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
  totalUsageLimit: "",
  perUserUsageLimit: "1",
  applicableCategories: ""
};

export default function AdminCouponsPage() {
  const { session } = useAuth();
  const [coupons, setCoupons] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (session?.user?.role === "admin") {
      couponsApi.adminList(session.token).then(setCoupons).catch((err) => setError(err.message));
    }
  }, [session]);

  if (!session || session.user.role !== "admin") {
    return (
      <main className="page empty">
        <p className="eyebrow">Admin</p>
        <h1>Admin access required.</h1>
        <Link className="button" to="/">Back home <span>→</span></Link>
      </main>
    );
  }

  function startEdit(c) {
    setEditingId(c._id);
    setForm({
      code: c.code,
      description: c.description || "",
      discountType: c.discountType,
      value: c.discountType === "fixed" ? String(c.value / 100) : String(c.value),
      minOrderRupees: String((c.minOrderAmount || 0) / 100),
      maxDiscountRupees: c.maxDiscountAmount !== null && c.maxDiscountAmount !== undefined ? String(c.maxDiscountAmount / 100) : "",
      expiresAt: new Date(c.expiresAt).toISOString().slice(0, 10),
      totalUsageLimit: c.totalUsageLimit ? String(c.totalUsageLimit) : "",
      perUserUsageLimit: String(c.perUserUsageLimit || 1),
      applicableCategories: (c.applicableCategories || []).join(", ")
    });
    setMessage("");
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
        discountType: form.discountType,
        value: form.discountType === "fixed" ? Math.round(Number(form.value) * 100) : Number(form.value),
        minOrderAmount: Math.round(Number(form.minOrderRupees || 0) * 100),
        maxDiscountAmount: form.maxDiscountRupees !== "" ? Math.round(Number(form.maxDiscountRupees) * 100) : null,
        expiresAt: new Date(`${form.expiresAt}T23:59:59Z`).toISOString(),
        totalUsageLimit: form.totalUsageLimit !== "" ? Number(form.totalUsageLimit) : null,
        perUserUsageLimit: Number(form.perUserUsageLimit || 1),
        applicableCategories: form.applicableCategories.split(",").map((s) => s.trim()).filter(Boolean)
      };

      if (editingId) {
        const updated = await couponsApi.update(session.token, editingId, payload);
        setCoupons((curr) => curr.map((c) => (c._id === updated._id ? updated : c)));
        setEditingId(null);
        setMessage("Coupon updated.");
      } else {
        const created = await couponsApi.create(session.token, payload);
        setCoupons((curr) => [created, ...curr]);
        setMessage("Coupon created.");
      }
      setForm(initialForm);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggle(coupon) {
    setError("");
    try {
      const updated = await couponsApi.toggle(session.token, coupon._id, !coupon.isActive);
      setCoupons((curr) => curr.map((c) => (c._id === updated._id ? updated : c)));
    } catch (err) {
      setError(err.message);
    }
  }

  const visible = coupons.filter((c) => c.code.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="admin-shell">
      <AdminSidebar />
      <main className="page">
        <p className="eyebrow">Admin promotions</p>
        <h1>Coupons.</h1>
      <div className="admin-links">
        <Link className="text-button" to="/admin/analytics">Analytics →</Link>
        <Link className="text-button" to="/admin/catalog">Products →</Link>
        <Link className="text-button" to="/admin/orders">Orders →</Link>
        <Link className="text-button" to="/admin/reviews">Reviews →</Link>
        <Link className="text-button" to="/admin/notifications">Notifications →</Link>
      </div>
      {error && <p className="form-error">{error}</p>}
      {message && <p className="success-message">{message}</p>}

      <form className="admin-edit-form" onSubmit={submit}>
        <h2>{editingId ? "Edit coupon" : "Create coupon"}</h2>
        <label>Code<input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required placeholder="SAVE10" /></label>
        <label>Description<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="10% off orders over ₹1,000" /></label>
        <label>
          Discount type
          <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}>
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed amount (₹)</option>
          </select>
        </label>
        <label>{form.discountType === "percentage" ? "Percentage (1-100)" : "Discount amount (₹)"}<input type="number" min="1" step="any" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} required /></label>
        <label>Minimum order (₹)<input type="number" min="0" value={form.minOrderRupees} onChange={(e) => setForm({ ...form, minOrderRupees: e.target.value })} /></label>
        <label>Max discount cap (₹, optional)<input type="number" min="0" value={form.maxDiscountRupees} onChange={(e) => setForm({ ...form, maxDiscountRupees: e.target.value })} /></label>
        <label>Expiry date<input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} required /></label>
        <label>Total usage limit (optional)<input type="number" min="1" value={form.totalUsageLimit} onChange={(e) => setForm({ ...form, totalUsageLimit: e.target.value })} /></label>
        <label>Per-user limit<input type="number" min="1" value={form.perUserUsageLimit} onChange={(e) => setForm({ ...form, perUserUsageLimit: e.target.value })} /></label>
        <label>Categories (comma-separated, optional)<input value={form.applicableCategories} onChange={(e) => setForm({ ...form, applicableCategories: e.target.value })} placeholder="Footwear, Accessories" /></label>
        <div className="admin-links">
          <button className="button" type="submit" disabled={saving}>{saving ? "Saving…" : editingId ? "Save coupon" : "Create coupon"} <span>→</span></button>
          {editingId && <button className="text-button" type="button" onClick={() => { setEditingId(null); setForm(initialForm); }}>Cancel</button>}
        </div>
      </form>

      <div className="catalog-tools">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search coupon code…" aria-label="Search coupons" />
      </div>

      <div className="cart-list">
        {!visible.length && <p className="lede">No coupons yet.</p>}
        {visible.map((c) => {
          const expired = new Date(c.expiresAt).getTime() <= Date.now();
          const label = c.discountType === "percentage" ? `${c.value}% off` : `₹${(c.value / 100).toLocaleString("en-IN")} off`;
          return (
            <div className="cart-row" key={c._id}>
              <span>
                <strong>{c.code}</strong> · {label} · Used {c.usedCount}{c.totalUsageLimit ? `/${c.totalUsageLimit}` : ""}
              </span>
              <span className="match-chip">{expired ? "Expired" : c.isActive ? "Active" : "Inactive"}</span>
              <button type="button" onClick={() => startEdit(c)}>Edit</button>
              <button type="button" onClick={() => toggle(c)}>{c.isActive ? "Disable" : "Enable"}</button>
            </div>
          );
        })}
      </div>
      </main>
    </div>
  );
}
