import { useState } from "react";
import { useToast } from "../../context/ToastContext.jsx";
import { useAdminApi, useAdminData, useFilters } from "./adminHooks.js";
import { asDateTime, label } from "./format.js";
import { Dialog, Empty, ListBody, PageHead, Select, Status, Views } from "./ui.jsx";

const DEFAULTS = { status: "", type: "" };
const VIEWS = [["", "All"], ["preview", "Preview only"], ["sent", "Sent"], ["pending", "Pending"], ["processing", "Sending"], ["failed", "Failed"], ["disabled", "Not sent"]];
const TYPES = [["welcome", "Welcome"], ["order_confirmation", "Order confirmation"], ["order_status", "Order update"], ["order_cancelled", "Order cancelled"], ["payment_confirmed", "Payment received"], ["password_reset", "Password reset"], ["low_stock_alert", "Low stock alert"]];
const typeName = (type) => TYPES.find(([key]) => key === type)?.[1] || label(type);
const statusName = (status) => VIEWS.find(([key]) => key === status)?.[1] || label(status);
const MODES = {
  live: "Emails are sent for real.",
  preview: "Emails are only written here and not sent. Set EMAIL_MODE to live to send them.",
  disabled: "Emails are switched off on this server. They are listed here but not sent.",
  invalid: "The email settings of this server are not valid, so nothing is sent."
};

export default function AdminNotificationsPage() {
  const api = useAdminApi();
  const toast = useToast();
  const { values, set, active, clear } = useFilters(DEFAULTS);
  const loaded = useAdminData("/admin/notifications", values);
  const [message, setMessage] = useState(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const { data } = loaded;
  const list = { ...loaded, data: data && { items: data.items, pagination: { page: data.page, limit: data.limit, total: data.total, totalPages: data.pages } } };
  const counts = data && { all: Object.values(data.summary).reduce((a, b) => a + b, 0), ...data.summary };

  async function run(id, work) {
    setBusy(id);
    try {
      await work();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy("");
    }
  }
  const read = (n) => run(n._id, async () => {
    setMessage(await api.get(`/admin/notifications/${n._id}/preview`));
    setOpen(true);
  });
  const retry = (n) => run(n._id, async () => {
    const { status } = await api.send("POST", `/admin/notifications/${n._id}/retry`);
    if (status === "failed") toast.error("Sending failed again");
    else toast.success(`Tried again: ${statusName(status).toLowerCase()}`);
    loaded.reload();
  });
  const canRetry = (n) => ["failed", "pending", "disabled"].includes(n.status) && n.type !== "password_reset" && n.attempts < n.maxAttempts;

  const columns = [
    { key: "subject", head: "Email", main: true, cell: (n) => <div><strong>{n.subject}</strong><small>To {n.recipient}</small></div> },
    { key: "type", head: "Kind", cell: (n) => typeName(n.type) },
    { key: "date", head: "Created", cell: (n) => asDateTime(n.createdAt) },
    { key: "status", head: "Status", cell: (n) => <span><Status value={n.status}>{statusName(n.status)}</Status>{n.status === "failed" && <small> {n.attempts} of {n.maxAttempts} tries{n.lastErrorCategory && `, ${label(n.lastErrorCategory).toLowerCase()}`}</small>}</span> },
    { key: "actions", head: "Actions", hideHead: true, align: "end", cell: (n) => (
      <div className="admin-row-actions">
        <button type="button" className="text-button" disabled={busy === n._id} onClick={() => read(n)} aria-label={`Read ${n.subject}`}>Read</button>
        {canRetry(n) && <button type="button" className="text-button" disabled={busy === n._id} onClick={() => retry(n)} aria-label={`Try again: ${n.subject}`}>Try again</button>}
      </div>
    ) }
  ];
  return (
    <>
      <PageHead title="Notifications" note={data && MODES[data.emailMode]}><button type="button" className="button-secondary" onClick={loaded.reload} disabled={loaded.loading}>Refresh</button></PageHead>
      <Views label="Email status" value={values.status} onChange={(status) => set({ status })} views={VIEWS} counts={counts} />
      <div className="admin-filters">
        <Select label="Kind of email" value={values.type} onChange={(type) => set({ type })} options={[["", "Every kind"], ...TYPES]} />
        {active && <button type="button" className="text-button" onClick={clear}>Clear filters</button>}
      </div>
      <ListBody list={list} noun="emails" caption="Emails" columns={columns} rowKey={(n) => n._id} filtered={active} onClear={clear} onPage={(page) => set({ page })} empty={<Empty title="No emails yet" />} />
      <Dialog open={open} title={message?.subject} onClose={() => setOpen(false)}>
        {message && <>
          <p>To {message.recipient}, {asDateTime(message.createdAt)}.{message.redacted && " The reset link is hidden, because anyone who has it can take over the account."}</p>
          <pre className="admin-text" tabIndex={0} aria-label="Text of the email">{message.previewText || "This email was never written, because emails are switched off."}</pre>
        </>}
      </Dialog>
    </>
  );
}
