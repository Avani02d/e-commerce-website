import { Link } from "react-router-dom";
import { useAdminData, useFilters } from "./adminHooks.js";
import { asDate, count, paise } from "./format.js";
import { Empty, ListBody, PageHead, SearchBox, Select, Status, Views } from "./ui.jsx";

const DEFAULTS = { q: "", role: "", activity: "", sort: "newest" };

export default function AdminCustomersPage() {
  const { values, set, active, clear } = useFilters(DEFAULTS);
  const list = useAdminData("/admin/customers", values);
  const columns = [
    { key: "name", head: "Name", main: true, cell: (c) => <div><Link to={`/admin/customers/${c._id}`}>{c.name}</Link><small>{c.email}</small></div> },
    { key: "role", head: "Role", cell: (c) => (c.role === "admin" ? <Status value="active">Administrator</Status> : "Customer") },
    { key: "joined", head: "Joined", cell: (c) => asDate(c.createdAt) },
    { key: "last", head: "Last order", cell: (c) => asDate(c.lastOrderAt) },
    { key: "orders", head: "Orders", align: "end", cell: (c) => count(c.orderCount) },
    { key: "value", head: "Order value", align: "end", cell: (c) => paise(c.valuePaise) }
  ];
  return (
    <>
      <PageHead title="Customers" />
      <Views label="Role" value={values.role} onChange={(role) => set({ role })} views={[["", "Everyone"], ["user", "Customers"], ["admin", "Administrators"]]} counts={list.data?.counts} />
      <div className="admin-filters">
        <SearchBox label="Search name or email" value={values.q} onChange={(q) => set({ q })} />
        <Select label="Orders" value={values.activity} onChange={(activity) => set({ activity })} options={[["", "With or without orders"], ["ordered", "Has ordered"], ["never", "Never ordered"]]} />
        <Select label="Sort customers" value={values.sort} onChange={(sort) => set({ sort })} options={[["newest", "Newest first"], ["oldest", "Oldest first"], ["name", "Name A to Z"], ["most-orders", "Most orders"], ["highest-value", "Highest order value"]]} />
        {active && <button type="button" className="text-button" onClick={clear}>Clear filters</button>}
      </div>
      <ListBody list={list} noun="people" caption="Customers" columns={columns} rowKey={(c) => c._id} filtered={active} onClear={clear} onPage={(page) => set({ page })}
        empty={<Empty title="Nobody has registered yet" />} />
    </>
  );
}
