import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useToast } from "../../context/ToastContext.jsx";
import { useAdminApi, useAdminData } from "./adminHooks.js";
import { asDate, asDateTime, count, label, orderRef, paise, plural, rupees } from "./format.js";
import { Dialog, Empty, Failed, Field, ListBody, Loading, PageHead, Status } from "./ui.jsx";

const BACK = { to: "/admin/customers", label: "Customers" };

function RoleDialog({ customer, open, onClose, onDone }) {
  const api = useAdminApi();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const promote = customer.role !== "admin";

  function close() {
    setPassword("");
    setError("");
    onClose();
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.send("PATCH", `/admin/customers/${customer._id}/role`, { role: promote ? "admin" : "user", password });
      toast.success(promote ? `${customer.name} is now an administrator` : `${customer.name} is no longer an administrator`);
      close();
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} title={promote ? `Make ${customer.name} an administrator?` : `Remove administrator access from ${customer.name}?`} onClose={close}>
      <form onSubmit={submit}>
        <p>{promote
          ? "They will be able to change products, orders, stock and coupons, see all customers, and give this access to others."
          : "They lose access to the admin area at once. Their own account and orders stay."}</p>
        <Field label="Your password" hint="Enter your own password, to be sure it is you." error={error}>
          {(aria) => <input {...aria} type="password" autoComplete="current-password" maxLength={128} required value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <div className="admin-dialog-actions">
          <button type="button" className="button-secondary" onClick={close}>Cancel</button>
          <button type="submit" className={`button ${promote ? "" : "is-danger"}`} disabled={busy || !password}>{busy ? "Checking…" : promote ? "Make administrator" : "Remove access"}</button>
        </div>
      </form>
    </Dialog>
  );
}

export default function AdminCustomerPage() {
  const { id } = useParams();
  const [page, setPage] = useState(1);
  const [asking, setAsking] = useState(false);
  const { data: customer, error, reload } = useAdminData(`/admin/customers/${id}`);
  const orders = useAdminData(`/admin/customers/${id}/orders`, { page });
  if (!customer || customer._id !== id) return <><PageHead title="Customer" back={BACK} />{error ? <Failed message={error} onRetry={reload} /> : <Loading label="Loading customer" />}</>;

  const admin = customer.role === "admin";
  const locked = customer.isYou ? "This is you. Another administrator has to change your role." : customer.isLastAdmin ? "The shop needs at least one administrator." : "";
  const address = customer.lastAddress;
  const columns = [
    { key: "ref", head: "Order", main: true, cell: (o) => <div><Link to={`/admin/orders/${o._id}`}>{orderRef(o._id)}</Link><small>{asDateTime(o.createdAt)}</small></div> },
    { key: "items", head: "Items", align: "end", cell: (o) => count(o.items.reduce((n, i) => n + i.quantity, 0)) },
    { key: "status", head: "Status", cell: (o) => <Status value={o.status} /> },
    { key: "payment", head: "Payment", cell: (o) => <>{label(o.paymentStatus)}, {label(o.paymentMethod).toLowerCase()}</> },
    { key: "total", head: "Total", align: "end", cell: (o) => rupees(o.total) }
  ];
  return (
    <>
      <PageHead title={customer.name} back={BACK} note={customer.email} />
      <dl className="admin-figures">
        <div><dt>Orders</dt><dd>{count(customer.orderCount)}<small>{Object.entries(customer.ordersByStatus).map(([s, n]) => `${count(n)} ${s}`).join(", ") || "None yet"}</small></dd></div>
        <div><dt>Order value</dt><dd>{paise(customer.valuePaise)}<small>Without cancelled orders</small></dd></div>
        <div><dt>Last order</dt><dd>{asDate(customer.lastOrderAt)}</dd></div>
        <div><dt>Reviews</dt><dd>{count(customer.reviewCount)}{customer.reviewCount > 0 && <small><Link className="text-button small" to={`/admin/reviews?q=${encodeURIComponent(customer.email)}`}>Read {plural(customer.reviewCount, "review")}</Link></small>}</dd></div>
      </dl>
      <div className="admin-grid">
        <section className="admin-panel" aria-labelledby="account">
          <div className="admin-panel-head"><h2 id="account">Account</h2></div>
          <dl className="admin-facts">
            <div><dt>Joined</dt><dd>{asDate(customer.createdAt)}</dd></div>
            <div><dt>Signs in with</dt><dd>{customer.authProvider === "google" ? "Google" : "Email and password"}</dd></div>
            <div><dt>Email confirmed</dt><dd>{customer.emailVerified ? "Yes" : "No"}</dd></div>
            {address && <div><dt>Last address</dt><dd>{[address.name, address.line1, address.line2, address.city, address.state, address.postalCode].filter(Boolean).join(", ")}</dd></div>}
          </dl>
        </section>
        <section className="admin-panel" aria-labelledby="access">
          <div className="admin-panel-head"><h2 id="access">Access</h2>{admin ? <Status value="active">Administrator</Status> : <Status value="user" />}</div>
          <p>{locked || (admin ? "Can use the whole admin area." : "Can only use the shop.")}</p>
          {!locked && <button type="button" className="button-secondary" style={{ marginTop: "1rem" }} onClick={() => setAsking(true)}>{admin ? "Remove administrator access" : "Make administrator"}</button>}
        </section>
        <section className="is-full" aria-labelledby="orders">
          <div className="admin-panel-head"><h2 id="orders">Orders</h2></div>
          <ListBody list={orders} noun="orders" caption={`Orders of ${customer.name}`} columns={columns} rowKey={(o) => o._id} onClear={() => setPage(1)} onPage={setPage}
            empty={<Empty title="No orders yet" />} />
        </section>
      </div>
      <RoleDialog customer={customer} open={asking} onClose={() => setAsking(false)} onDone={reload} />
    </>
  );
}
