import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminSidebar from "./AdminSidebar.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { reviewsApi } from "../../services/api";

export default function AdminReviewsPage() {
  const { session } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (session?.user?.role === "admin") {
      reviewsApi.adminList(session.token).then(setReviews).catch((err) => setError(err.message));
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

  async function changeStatus(id, status) {
    setError("");
    setMessage("");
    try {
      const updated = await reviewsApi.moderate(session.token, id, status);
      setReviews((curr) => curr.map((r) => (r.id === updated.id ? { ...r, status: updated.status } : r)));
      setMessage(`Review marked ${updated.status}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(id) {
    if (!window.confirm("Permanently delete this review?")) return;
    setError("");
    try {
      await reviewsApi.remove(session.token, id);
      setReviews((curr) => curr.filter((r) => r.id !== id));
      setMessage("Review deleted.");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-shell">
      <AdminSidebar />
      <main className="page">
        <p className="eyebrow">Admin moderation</p>
        <h1>Reviews.</h1>
      <div className="admin-links">
        <Link className="text-button" to="/admin/analytics">Analytics →</Link>
        <Link className="text-button" to="/admin/catalog">Products →</Link>
        <Link className="text-button" to="/admin/orders">Orders →</Link>
        <Link className="text-button" to="/admin/coupons">Coupons →</Link>
        <Link className="text-button" to="/admin/notifications">Notifications →</Link>
      </div>
      {error && <p className="form-error">{error}</p>}
      {message && <p className="success-message">{message}</p>}
      <div className="cart-list">
        {!reviews.length && <p className="lede">No reviews submitted yet.</p>}
        {reviews.map((r) => (
          <div className="cart-row" key={r.id}>
            <span>
              <strong>{r.product?.name || "Product"}</strong> · {r.rating}★ · {r.title}
              <br />
              <small>{r.user?.email || "User"} — {r.body}</small>
            </span>
            <select
              value={r.status}
              onChange={(e) => changeStatus(r.id, e.target.value)}
              aria-label={`Moderation status for ${r.title}`}
            >
              <option value="published">published</option>
              <option value="hidden">hidden</option>
              <option value="flagged">flagged</option>
            </select>
            <button type="button" onClick={() => remove(r.id)}>Delete</button>
          </div>
        ))}
      </div>
      </main>
    </div>
  );
}
