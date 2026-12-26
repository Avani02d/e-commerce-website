import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminSidebar from "./AdminSidebar.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { notificationsApi } from "../../services/api";

export default function AdminNotificationsPage() {
  const { session } = useAuth();
  const [data, setData] = useState(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    if (!session?.token || session.user?.role !== "admin") return;
    setLoading(true);
    setError("");
    try {
      const result = await notificationsApi.list(session.token, statusFilter ? { status: statusFilter } : {});
      setData(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [session, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  if (!session || session.user?.role !== "admin") {
    return (
      <main className="page empty">
        <p className="eyebrow">Admin</p>
        <h1>Admin access required.</h1>
        <Link className="button" to="/">Back home <span>→</span></Link>
      </main>
    );
  }

  async function openPreview(id) {
    setError("");
    try {
      setPreview(await notificationsApi.preview(session.token, id));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRetry(id) {
    setError("");
    setMessage("");
    try {
      const updated = await notificationsApi.retry(session.token, id);
      setMessage(`Retry attempted: status is now ${updated.status}.`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-shell">
      <AdminSidebar />
      <main className="page">
        <p className="eyebrow">Outbox &amp; delivery</p>
        <h1>Notifications.</h1>
      <div className="admin-links">
        <Link className="text-button" to="/admin/analytics">Analytics →</Link>
        <Link className="text-button" to="/admin/orders">Orders →</Link>
        <Link className="text-button" to="/admin/catalog">Products →</Link>
        <Link className="text-button" to="/admin/coupons">Coupons →</Link>
        <Link className="text-button" to="/admin/reviews">Reviews →</Link>
      </div>

      {data && (
        <div className="analytics-disclaimer">
          Active email mode: <strong>{data.emailMode}</strong>. Password reset links are redacted inside the outbox for account security.
        </div>
      )}

      <div className="catalog-tools">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter notifications by status"
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="preview">Preview</option>
          <option value="sent">Sent</option>
          <option value="failed">Failed</option>
          <option value="disabled">Disabled</option>
        </select>
        <button type="button" className="preset-btn" onClick={load} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      {error && <p className="form-error">{error}</p>}
      {message && <p className="success-message">{message}</p>}

      {data?.summary && (
        <div className="admin-summary four-col">
          <div><span>Previewed</span><strong>{data.summary.preview}</strong></div>
          <div><span>Sent</span><strong>{data.summary.sent}</strong></div>
          <div><span>Failed</span><strong>{data.summary.failed}</strong></div>
          <div><span>Disabled</span><strong>{data.summary.disabled}</strong></div>
        </div>
      )}

      <div className="cart-list">
        {!loading && !data?.items?.length && (
          <p className="lede">No notifications queued yet.</p>
        )}
        {data?.items?.map((item) => (
          <div className="cart-row notification-row" key={item._id}>
            <span>
              <strong>{item.type}</strong> · {item.subject}
              <br />
              <small>
                {item.recipient} · {new Date(item.createdAt).toLocaleString()} · Attempts: {item.attempts}/{item.maxAttempts}
                {item.lastErrorCategory ? ` · Error: ${item.lastErrorCategory}` : ""}
              </small>
            </span>
            <span className="match-chip">{item.status}</span>
            <div className="notification-actions">
              <button type="button" className="text-button" onClick={() => openPreview(item._id)}>
                Preview
              </button>
              {["failed", "pending"].includes(item.status) && item.type !== "password_reset" && (
                <button type="button" className="preset-btn" onClick={() => handleRetry(item._id)}>
                  Retry
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {preview && (
        <section className="admin-order-detail" aria-label="Notification preview">
          <div className="section-head compact">
            <div>
              <p className="eyebrow">{preview.type} · {preview.status}</p>
              <h2>{preview.subject}</h2>
            </div>
            <button type="button" className="text-button" onClick={() => setPreview(null)}>Close</button>
          </div>
          {preview.redacted && (
            <p className="order-reference">Sensitive reset link content is redacted in the admin preview.</p>
          )}
          <pre className="notification-preview-text">{preview.previewText}</pre>
        </section>
      )}
      </main>
    </div>
  );
}
