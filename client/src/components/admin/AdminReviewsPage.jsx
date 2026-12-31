import { useState } from "react";
import { Link } from "react-router-dom";
import { useToast } from "../../context/ToastContext.jsx";
import { IconStar } from "../common/Icons.jsx";
import { useAdminApi, useAdminArea, useAdminData, useFilters, useSelection } from "./adminHooks.js";
import { asDate, plural } from "./format.js";
import { BulkBar, Empty, ListBody, PageHead, SearchBox, Select, Status, Views } from "./ui.jsx";

const DEFAULTS = { q: "", view: "", rating: "", sort: "newest" };
const VIEWS = [["", "All"], ["waiting", "To check"], ["published", "Published"], ["flagged", "Flagged"], ["hidden", "Hidden"]];
const DONE = { published: "approved", hidden: "hidden", flagged: "flagged", delete: "deleted" };

export default function AdminReviewsPage() {
  const api = useAdminApi();
  const toast = useToast();
  const { confirm, refreshTodo } = useAdminArea();
  const { values, set, active, clear } = useFilters(DEFAULTS);
  const list = useAdminData("/admin/reviews", values);
  const selection = useSelection((list.data?.items || []).map((r) => r.id));
  const [busy, setBusy] = useState(false);

  async function act(ids, action) {
    if (busy) return;
    if (action === "delete" && !(await confirm({ title: `Delete ${plural(ids.length, "review")}?`, body: "This cannot be undone. Hide it instead to only take it out of the shop.", action: "Delete", danger: true }))) return;
    setBusy(true);
    try {
      const { count } = await api.send("POST", "/admin/reviews/bulk", { ids, action });
      toast.success(`${plural(count, "review")} ${DONE[action]}`);
      selection.clear();
      await list.reload();
      refreshTodo();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  }

  const button = (r, action, name) => <button type="button" className={`text-button ${action === "delete" ? "is-danger" : ""}`} disabled={busy} onClick={() => act([r.id], action)} aria-label={`${name}: ${r.title}`}>{name}</button>;
  const columns = [
    { key: "review", head: "Review", main: true, cell: (r) => (
      <div className="admin-review">
        <strong>{r.title}</strong>
        <p>{r.body}</p>
        <small>{r.user ? <Link to={`/admin/customers/${r.user._id}`}>{r.user.name}</Link> : "Deleted account"}, {asDate(r.createdAt)}{r.verifiedPurchase && ", bought it"}</small>
      </div>
    ) },
    { key: "rating", head: "Stars", cell: (r) => <span className="admin-stars"><IconStar size={14} filled /> {r.rating}</span> },
    { key: "product", head: "Product", cell: (r) => (r.product ? <Link className="text-button" to={`/admin/catalog/${r.product._id}`}>{r.product.name}</Link> : "Deleted product") },
    { key: "status", head: "Status", cell: (r) => <span><Status value={r.status} />{r.status === "published" && !r.moderatedAt && <small> not checked yet</small>}</span> },
    { key: "actions", head: "Actions", hideHead: true, align: "end", cell: (r) => (
      <div className="admin-row-actions">
        {(r.status !== "published" || !r.moderatedAt) && button(r, "published", "Approve")}
        {r.status !== "flagged" && button(r, "flagged", "Flag")}
        {r.status !== "hidden" && button(r, "hidden", "Hide")}
        {button(r, "delete", "Delete")}
      </div>
    ) }
  ];
  return (
    <>
      <PageHead title="Reviews" note="Reviews appear in the shop at once. Approve them after reading, or hide them." />
      <Views label="Review status" value={values.view} onChange={(view) => set({ view })} views={VIEWS} counts={list.data?.counts} />
      <div className="admin-filters">
        <SearchBox label="Search text, product or customer" value={values.q} onChange={(q) => set({ q })} />
        <Select label="Stars" value={values.rating} onChange={(rating) => set({ rating })} options={[["", "Any rating"], ...[5, 4, 3, 2, 1].map((n) => [String(n), n === 1 ? "1 star" : `${n} stars`])]} />
        <Select label="Sort reviews" value={values.sort} onChange={(sort) => set({ sort })} options={[["newest", "Newest first"], ["oldest", "Oldest first"], ["lowest", "Lowest rating"], ["highest", "Highest rating"]]} />
        {active && <button type="button" className="text-button" onClick={clear}>Clear filters</button>}
      </div>
      <BulkBar selection={selection} noun={selection.ids.length === 1 ? "review" : "reviews"}>
        <button type="button" className="preset-btn" disabled={busy} onClick={() => act(selection.ids, "published")}>Approve</button>
        <button type="button" className="preset-btn" disabled={busy} onClick={() => act(selection.ids, "flagged")}>Flag</button>
        <button type="button" className="preset-btn" disabled={busy} onClick={() => act(selection.ids, "hidden")}>Hide</button>
        <button type="button" className="preset-btn is-danger" disabled={busy} onClick={() => act(selection.ids, "delete")}>Delete</button>
      </BulkBar>
      <ListBody list={list} noun="reviews" caption="Reviews" columns={columns} rowKey={(r) => r.id} selection={selection} selectLabel={(r) => r.title} filtered={active} onClear={clear} onPage={(page) => set({ page })}
        empty={<Empty title="No reviews yet"><p>Customers can review a product on its page.</p></Empty>} />
    </>
  );
}
