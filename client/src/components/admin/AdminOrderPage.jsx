import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useToast } from "../../context/ToastContext.jsx";
import { useAdminApi, useAdminArea, useAdminData } from "./adminHooks.js";
import { asDateTime, count, label, orderRef, rupees } from "./format.js";
import { useOrderStep } from "./orderActions.js";
import { Failed, Loading, PageHead, Status, Table } from "./ui.jsx";

const BACK = { to: "/admin/orders", label: "Orders" };
const ACTIONS = { paid: "Mark as paid", shipped: "Mark as shipped", delivered: "Mark as delivered", cancelled: "Cancel order" };

export default function AdminOrderPage() {
  const { id } = useParams();
  const api = useAdminApi();
  const toast = useToast();
  const { confirm, refreshTodo } = useAdminArea();
  const changeStep = useOrderStep();
  const { data: order, error, reload, setData } = useAdminData(`/orders/admin/${id}`);
  const [busy, setBusy] = useState(false);
  if (!order || order._id !== id) return <><PageHead title="Order" back={BACK} />{error ? <Failed message={error} onRetry={reload} /> : <Loading label="Loading order" />}</>;

  async function step(status) {
    setBusy(true);
    const next = await changeStep(order, status);
    if (next) {
      setData(next);
      refreshTodo();
    }
    setBusy(false);
  }
  async function refunded() {
    if (!(await confirm({ title: "Have you refunded this payment?", body: "Make the refund in the Razorpay dashboard first. This only records it here and moves no money.", action: "Yes, it is refunded" }))) return;
    setBusy(true);
    try {
      setData(await api.send("POST", `/admin/orders/${order._id}/refunded`));
      toast.success("Marked as refunded");
      refreshTodo();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function pdf() {
    try {
      await api.download(`/orders/${order._id}/pdf`, {}, `shopwise-order-${order._id.slice(-8)}.pdf`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  const discount = (order.discountAmount || 0) / 100;
  const address = order.shippingAddress;
  const steps = order.nextStatuses || [];
  const main = steps.find((s) => s !== "cancelled" && (s !== "paid" || order.paymentStatus !== "paid"));
  const items = order.items.map((item, i) => ({ ...item, key: String(i) }));
  const columns = [
    { key: "name", head: "Item", main: true, cell: (i) => <div><Link to={`/admin/catalog/${i.product}`}>{i.name}</Link>{i.sku && <small>{i.sku}</small>}</div> },
    { key: "price", head: "Price", align: "end", cell: (i) => rupees(i.price) },
    { key: "quantity", head: "Quantity", align: "end", cell: (i) => count(i.quantity) },
    { key: "sum", head: "Sum", align: "end", cell: (i) => rupees(i.price * i.quantity) }
  ];
  return (
    <>
      <PageHead title={`Order ${orderRef(order._id)}`} back={BACK} note={<><Status value={order.status} /> Placed {asDateTime(order.createdAt)}</>}>
        <button type="button" className="button-secondary" onClick={pdf}>Download PDF</button>
        {steps.filter((s) => s !== main).map((s) => <button key={s} type="button" className={`button-secondary ${s === "cancelled" ? "is-danger" : ""}`} disabled={busy} onClick={() => step(s)}>{ACTIONS[s]}</button>)}
        {main && <button type="button" className="button" disabled={busy} onClick={() => step(main)}>{ACTIONS[main]}</button>}
      </PageHead>
      {order.paymentStatus === "refund_pending" && (
        <div className="admin-note">
          This order was cancelled after it was paid. Refund {rupees(order.total)} in the Razorpay dashboard, then record it here.{" "}
          <button type="button" className="text-button" disabled={busy} onClick={refunded}>Mark as refunded</button>
        </div>
      )}
      {steps.length === 1 && steps[0] === "cancelled" && order.status === "pending" && <p className="admin-note">The customer has not paid yet. The order moves on by itself when the payment arrives.</p>}
      <div className="admin-grid">
        <div className="is-two-thirds admin-stack">
          <Table caption="Ordered items" columns={columns} rows={items} rowKey={(i) => i.key} />
          <section className="admin-panel" aria-labelledby="sum">
            <h2 id="sum" className="sr-only">Total</h2>
            <dl className="admin-facts">
              <div><dt>Subtotal</dt><dd>{rupees(order.subtotal ?? order.total + discount)}</dd></div>
              {discount > 0 && <div><dt>Discount{order.couponCode && ` (${order.couponCode})`}</dt><dd>−{rupees(discount)}</dd></div>}
              <div className="is-total"><dt>Total</dt><dd>{rupees(order.total)}</dd></div>
            </dl>
          </section>
        </div>
        <div className="is-third admin-stack">
          <section className="admin-panel" aria-labelledby="customer">
            <div className="admin-panel-head"><h2 id="customer">Customer</h2></div>
            <dl className="admin-facts">
              <div><dt>Name</dt><dd>{order.user ? <Link className="text-button" to={`/admin/customers/${order.user._id}`}>{order.user.name}</Link> : "Deleted account"}</dd></div>
              {order.user?.email && <div><dt>Email</dt><dd>{order.user.email}</dd></div>}
              {address && <div><dt>Deliver to</dt><dd>{[address.name, address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(", "), address.country].filter(Boolean).map((line, i) => <span key={i} style={{ display: "block" }}>{line}</span>)}</dd></div>}
            </dl>
          </section>
          <section className="admin-panel" aria-labelledby="payment">
            <div className="admin-panel-head"><h2 id="payment">Payment</h2><Status value={order.paymentStatus} /></div>
            <dl className="admin-facts">
              <div><dt>Method</dt><dd>{label(order.paymentMethod)}</dd></div>
              {order.paidAt && <div><dt>Paid</dt><dd>{asDateTime(order.paidAt)}</dd></div>}
              {order.refundedAt && <div><dt>Refunded</dt><dd>{asDateTime(order.refundedAt)}</dd></div>}
              {order.razorpayPaymentId && <div><dt>Payment ID</dt><dd>{order.razorpayPaymentId}</dd></div>}
              {order.status === "pending" && order.paymentMethod !== "cod" && order.reservationExpiresAt && <div><dt>Items held until</dt><dd>{asDateTime(order.reservationExpiresAt)}</dd></div>}
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}
