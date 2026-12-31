import { useAdminData, useFilters } from "./adminHooks.js";
import { asDateTime, label } from "./format.js";
import { Empty, ListBody, PageHead, SearchBox, Select } from "./ui.jsx";

const DEFAULTS = { q: "", type: "" };
const TYPES = [["", "Everything"], ["product", "Products"], ["inventory", "Inventory"], ["order", "Orders"], ["coupon", "Coupons"], ["review", "Reviews"], ["customer", "Customers and roles"], ["notification", "Notifications"], ["report", "Exports"]];
const show = (value) => (value === null || value === undefined || value === "" ? "empty" : typeof value === "object" ? JSON.stringify(value) : String(value));

/** What an entry changed: { field: { from, to } } for edits, or a list of stock lines. */
function Changes({ changes }) {
  if (!changes) return null;
  const lines = Array.isArray(changes.items)
    ? changes.items.map((i) => `${i.name}: ${show(i.before)} to ${show(i.after)}`)
    : Object.entries(changes).map(([key, c]) => `${label(key)}: ${c && typeof c === "object" && "to" in c ? `${show(c.from)} to ${show(c.to)}` : show(c)}`);
  if (!lines.length) return null;
  return <details className="admin-changes"><summary>Details</summary><ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul></details>;
}

export default function AdminActivityPage() {
  const { values, set, active, clear } = useFilters(DEFAULTS);
  const list = useAdminData("/admin/activity", values);
  const columns = [
    { key: "summary", head: "What happened", main: true, cell: (e) => <div>{e.summary}<Changes changes={e.changes} /></div> },
    { key: "actor", head: "By", cell: (e) => e.actorEmail || "Deleted account" },
    { key: "date", head: "When", cell: (e) => asDateTime(e.createdAt) },
    { key: "ip", head: "From address", cell: (e) => e.ip || "Unknown" }
  ];
  return (
    <>
      <PageHead title="Activity log" note="What administrators changed. Entries cannot be edited or deleted." />
      <div className="admin-filters">
        <SearchBox label="Search text or administrator" value={values.q} onChange={(q) => set({ q })} />
        <Select label="Area" value={values.type} onChange={(type) => set({ type })} options={TYPES} />
        {active && <button type="button" className="text-button" onClick={clear}>Clear filters</button>}
      </div>
      <ListBody list={list} noun="entries" caption="Administrator activity" columns={columns} rowKey={(e) => e._id} filtered={active} onClear={clear} onPage={(page) => set({ page })}
        empty={<Empty title="Nothing has been changed yet" />} />
    </>
  );
}
