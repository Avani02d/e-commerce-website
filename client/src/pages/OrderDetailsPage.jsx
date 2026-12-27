import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { invoiceApi, orderApi } from "../services/api";

const statusSteps = ["pending", "paid", "shipped", "delivered"];

export default function OrderDetailsPage() {
  const { id } = useParams();
  const { session } = useAuth();
  const [order, setOrder] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (session) {
      setLoadError("");
      orderApi
        .get(session.token, id)
        .then(setOrder)
        .catch((err) => setLoadError(err.message));
    }
  }, [session, id]);

  if (!session) {
    return (
      <main className="page empty">
        <h1>Sign in to view this order.</h1>
        <Link className="button" to="/account">
          Go to account
        </Link>
      </main>
    );
  }
  if (loadError) {
    return (
      <main className="page empty">
        <h1>{loadError}</h1>
        <Link className="button" to="/orders">
          Back to orders
        </Link>
      </main>
    );
  }
  if (!order) {
    return (
      <main className="page empty">
        <p className="lede">Loading order…</p>
      </main>
    );
  }

  async function cancel() {
    if (!window.confirm("Cancel this order? Items will be returned to inventory.")) return;
    setSaving(true);
    setActionError("");
    try {
      setOrder(await orderApi.cancel(session.token, order._id));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function downloadPdf() {
    setDownloadingPdf(true);
    setActionError("");
    try {
      const blob = await invoiceApi.download(session.token, order._id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `shopwise-order-${order._id.slice(-8).toLowerCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setDownloadingPdf(false);
    }
  }

  const currentStep = statusSteps.indexOf(order.status);
  return (
    <main className="page">
      <h1>Order details.</h1>
      <p className="lede">
        Order #{order._id.slice(-8)}, placed {new Date(order.createdAt).toLocaleDateString()} · {order.status}
        {order.paymentStatus ? ` · Payment: ${order.paymentStatus}` : ""}
        {order.paymentMethod ? ` (${order.paymentMethod})` : ""}
      </p>
      {order.status === "pending" && order.paymentMethod === "cod" && (
        <p className="order-reference">
          Cash on Delivery order confirmed — payment is due on delivery (demo storefront; no real goods shipped).
        </p>
      )}
      {order.status === "pending" && order.paymentMethod !== "cod" && order.reservationExpiresAt && (
        <p className="order-reference">
          Inventory reserved until {new Date(order.reservationExpiresAt).toLocaleTimeString()} awaiting online payment.
        </p>
      )}
      {order.status === "cancelled" ? (
        <div className="order-cancelled">
          <strong>Order cancelled</strong>
          <span>
            Inventory has been released and this order will not be fulfilled.
            {order.paymentStatus === "refund_pending"
              ? " Refund is pending manual review and gateway reconciliation."
              : ""}
          </span>
        </div>
      ) : (
        <ol className="order-timeline" aria-label={`Order status: ${order.status}`} style={{ "--progress": Math.max(currentStep, 0) / 4 }}>
          {statusSteps.map((status, index) => (
            <li
              className={index <= currentStep ? "timeline-step active" : "timeline-step"}
              style={{ "--step": index }}
              aria-current={index === currentStep ? "step" : undefined}
              key={status}
            >
              {status}
            </li>
          ))}
        </ol>
      )}
      <div className="cart-list">
        {order.items.map((item, index) => (
          <div className="cart-row" key={`${item.product}-${index}`}>
            <span>
              {item.name} × {item.quantity}
            </span>
            <strong>₹{(item.price * item.quantity).toLocaleString("en-IN")}</strong>
            <span>₹{item.price.toLocaleString("en-IN")}</span>
          </div>
        ))}
      </div>
      {order.discountAmount > 0 && (
        <>
          <div className="cart-total order-breakdown">
            <span>Subtotal</span>
            <span>₹{(order.subtotal ?? (order.total + order.discountAmount / 100)).toLocaleString("en-IN")}</span>
          </div>
          <div className="cart-total order-breakdown">
            <span>Discount {order.couponCode ? `(${order.couponCode})` : ""}</span>
            <span className="discount-text">−₹{(order.discountAmount / 100).toLocaleString("en-IN")}</span>
          </div>
        </>
      )}
      <div className="cart-total">
        <span>Total</span>
        <strong>₹{order.total.toLocaleString("en-IN")}</strong>
      </div>
      {actionError && <p className="form-error">{actionError}</p>}
      <div className="admin-links">
        <button type="button" className="preset-btn" onClick={downloadPdf} disabled={downloadingPdf}>
          {downloadingPdf ? "Preparing PDF…" : "Download PDF summary"}
        </button>
        {["pending", "paid"].includes(order.status) && (
          <button className="text-button" onClick={cancel} disabled={saving}>
            {saving ? "Cancelling…" : "Cancel order"}
          </button>
        )}
        <Link className="button" to="/orders">
          Back to orders
        </Link>
      </div>
    </main>
  );
}
