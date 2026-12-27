import { useState } from "react";
import { Link } from "react-router-dom";
import { useToast } from "../../context/ToastContext.jsx";
import { useAdminApi, useAdminArea, useAdminData, useFilters } from "./adminHooks.js";
import { asDateTime, count, label, orderRef, paise, rupees } from "./format.js";
import { Empty, ListBody, PageHead, SearchBox, Select, Status, Views } from "./ui.jsx";
import { useOrderStep } from "./orderActions.js";

const DEFAULTS = { q: "", status: "", payment: "", method: "", from: "", to: "", sort: "newest" };
const VIEWS = [["", "All"], ["pending", "Pending"], ["paid", "Paid"], ["shipped", "Shipped"], ["delivered", "Delivered"], ["cancelled", "Cancelled"]];
const PAYMENTS = ["unpaid", "pending", "paid", "failed", "refund_pending", "refunded"];

export default function AdminOrders() {
  const api = useAdminApi();
  const toast = useToast();
  const { refreshTodo } = useAdminArea();
  const { values, set, active, clear } = useFilters(DEFAULTS);
  const list = useAdminData("/admin/orders", values);
  const changeStep = useOrderStep();
  const [busy, setBusy] = useState("");

  async function change(order, status) {
    setBusy(order._id);
    if (await changeStep(order, status)) {
      await list.reload();
      refreshTodo();
    }
    setBusy("");
  }
  async function exportCsv() {
    const dated = values.from || values.to;
    const end = values.to || new Date().toISOString().slice(0, 10);
    const start = values.from || new Date(new Date(end).getTime() - 365 * 86400_000).toISOString().slice(0, 10);
    const range = dated ? { range: "custom", start, end } : { range: "90d" };
    try {
      await api.download("/admin/analytics/export", { report: "orders", ...range }, "shopwise-orders.csv");
      toast.success(dated ? "Exported the orders of these dates" : "Exported the orders of the last 90 days");
    } catch (error) {
      toast.error(error.message);
    }
  }

  const columns = [
    { key: "ref", head: "Order", main: true, cell: (o) => <div><Link to={`/admin/orders/${o._id}`} aria-label={`View order ${orderRef(o._id)}`}>{orderRef(o._id)}</Link><small>{asDateTime(o.createdAt)}</small></div> },
    { key: "customer", head: "Customer", cell: (o) => (o.user ? <Link className="text-button" to={`/admin/customers/${o.user._id}`}>{o.user.name}</Link> : "Deleted account") },
    { key: "items", head: "Items", align: "end", cell: (o) => count(o.items.reduce((n, i) => n + i.quantity, 0)) },
    { key: "payment", head: "Payment", cell: (o) => <span>{o.paymentStatus === "refund_pending" ? <Status value="refund_pending" /> : label(o.paymentStatus)}<small> {label(o.paymentMethod)}</small></span> },
    { key: "total", head: "Total", align: "end", cell: (o) => rupees(o.total) },
    { key: "status", head: "Status", cell: (o) => (o.nextStatuses.length ? (
      <select className="admin-select" aria-label={`Status of order ${orderRef(o._id)}`} value={o.status} disabled={busy === o._id} onChange={(e) => change(o, e.target.value)}>
        {[o.status, ...o.nextStatuses].map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </select>
    ) : <Status value={o.status} />) }
  ];
  return (
    <>
      <PageHead title="Orders" note={list.data && `${paise(list.data.valuePaise)} in the orders below, without cancelled ones`}>
        <button type="button" className="button-secondary" onClick={exportCsv}>Export orders</button>
      </PageHead>
      <Views label="Order status" value={values.status} onChange={(status) => set({ status })} views={VIEWS} counts={list.data?.counts} />
      <div className="admin-filters">
        <SearchBox label="Search order, customer or product" value={values.q} onChange={(q) => set({ q })} />
        <Select label="Payment" value={values.payment} onChange={(payment) => set({ payment })} options={[["", "Any payment"], ...PAYMENTS.map((p) => [p, label(p)])]} />
        <Select label="Payment method" value={values.method} onChange={(method) => set({ method })} options={[["", "Any method"], ["cod", "Cash on delivery"], ["online", "Online"]]} />
        <Select label="Sort orders" value={values.sort} onChange={(sort) => set({ sort })} options={[["newest", "Newest first"], ["oldest", "Oldest first"], ["total-high", "Highest total"], ["total-low", "Lowest total"]]} />
        <div className="admin-dates"><label className="admin-date">From <input type="date" value={values.from} max={values.to || undefined} onChange={(e) => set({ from: e.target.value })} /></label>
        <label className="admin-date">To <input type="date" value={values.to} min={values.from || undefined} onChange={(e) => set({ to: e.target.value })} /></label></div>
        {active && <button type="button" className="text-button" onClick={clear}>Clear filters</button>}
      </div>
      <ListBody list={list} noun="orders" caption="Orders" columns={columns} rowKey={(o) => o._id} filtered={active} onClear={clear} onPage={(page) => set({ page })}
        empty={<Empty title="No orders yet"><p>They appear here as soon as a customer checks out.</p></Empty>} />
    </>
  );
}
