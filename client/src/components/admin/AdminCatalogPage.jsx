import { useState } from "react";
import { Link } from "react-router-dom";
import { useToast } from "../../context/ToastContext.jsx";
import { priceLabel } from "../../utils/variants.js";
import { useAdminApi, useAdminArea, useAdminData, useFilters, useSelection } from "./adminHooks.js";
import { count, plural } from "./format.js";
import { BulkBar, Dialog, Empty, Field, ListBody, PageHead, SearchBox, Select, Status, Thumb, Views } from "./ui.jsx";

const DEFAULTS = { q: "", status: "", category: "", brand: "", family: "", stock: "", sort: "newest" };
const VIEWS = [["", "All"], ["active", "Active"], ["draft", "Drafts"], ["archived", "Archived"]];
const SORTS = [["newest", "Newest first"], ["oldest", "Oldest first"], ["name", "Name A to Z"], ["name-desc", "Name Z to A"], ["price-low", "Lowest price"], ["price-high", "Highest price"], ["stock-low", "Least stock"], ["stock-high", "Most stock"], ["best-selling", "Best selling"]];
const stockOf = (p) => (p.stock < 1 ? "out" : p.stock <= (p.lowStockThreshold ?? 10) ? "low" : null);

export default function AdminCatalogPage() {
  const api = useAdminApi();
  const toast = useToast();
  const { confirm, refreshTodo } = useAdminArea();
  const { values, set, active, clear } = useFilters(DEFAULTS);
  const list = useAdminData("/admin/products", values);
  const { data: options } = useAdminData("/admin/products/options");
  const selection = useSelection((list.data?.items || []).map((p) => p._id));
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(false);
  const [category, setCategory] = useState("");

  async function run(work) {
    if (busy) return;
    setBusy(true);
    try {
      await work();
      await list.reload();
      refreshTodo();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function bulk(action, value) {
    const ids = selection.ids;
    if (action === "delete" && !(await confirm({
      title: `Delete ${plural(ids.length, "product")}?`, danger: true, action: "Delete",
      body: "Their images, reviews and stock are deleted too. This cannot be undone. Archive them instead to only take them off sale."
    }))) return;
    await run(async () => {
      const { done, failed } = await api.send("POST", "/admin/products/bulk", { ids, action, value });
      if (done.length) toast.success(`${plural(done.length, "product")} ${action === "delete" ? "deleted" : "updated"}`);
      if (failed.length) toast.error(`${plural(failed.length, "product")} not changed. ${failed[0].name || ""}: ${failed[0].message}`);
      selection.clear();
      setMoving(false);
    });
  }

  const setStatus = (product, status, done) => run(async () => {
    await api.send("PATCH", `/admin/products/${product._id}/status`, { status });
    toast.success(`${product.name} ${done}`);
  });
  const duplicate = (product) => run(async () => {
    const copy = await api.send("POST", `/admin/products/${product._id}/duplicate`);
    toast.success(`Created the draft ${copy.name}`);
  });
  async function remove(product) {
    if (!(await confirm({
      title: `Delete ${product.name}?`, danger: true, action: "Delete",
      body: "Its images, reviews and stock are deleted too. This cannot be undone. Archive it instead to only take it off sale."
    }))) return;
    await run(async () => {
      await api.send("DELETE", `/products/${product._id}`);
      toast.success(`${product.name} deleted`);
    });
  }

  const columns = [
    { key: "name", head: "Product", main: true, cell: (p) => (
      <div className="admin-product"><Thumb product={p} /><div>
        <Link to={`/admin/catalog/${p._id}`}>{p.name}</Link>
        <small>{[p.brand, p.colour, p.sku].filter(Boolean).join(" · ") || "No brand"}</small>
      </div></div>
    ) },
    { key: "status", head: "Status", cell: (p) => <Status value={p.status} /> },
    { key: "category", head: "Category", cell: (p) => p.category },
    { key: "price", head: "Price", align: "end", cell: (p) => priceLabel(p) },
    { key: "stock", head: "Stock", align: "end", cell: (p) => <span>{count(p.stock)}{p.variants?.length > 0 && <small> in {plural(p.variants.length, "option")}</small>} {stockOf(p) && <Status value={stockOf(p)} />}</span> },
    { key: "actions", head: "Actions", hideHead: true, align: "end", cell: (p) => (
      <div className="admin-row-actions">
        <Link className="text-button" to={`/admin/catalog/${p._id}`} aria-label={`Edit ${p.name}`}>Edit</Link>
        <button type="button" className="text-button" disabled={busy} onClick={() => duplicate(p)} aria-label={`Duplicate ${p.name}`}>Duplicate</button>
        {p.status === "active"
          ? <button type="button" className="text-button" disabled={busy} onClick={() => setStatus(p, "archived", "archived")} aria-label={`Archive ${p.name}`}>Archive</button>
          : <button type="button" className="text-button" disabled={busy} onClick={() => setStatus(p, "active", "is on sale")} aria-label={`Publish ${p.name}`}>Publish</button>}
        <button type="button" className="text-button is-danger" disabled={busy} onClick={() => remove(p)} aria-label={`Delete ${p.name}`}>Delete</button>
      </div>
    ) }
  ];
  const pick = (first, names = []) => [["", first], ...names.map((n) => [n, n])];

  return (
    <>
      <PageHead title="Products"><Link className="button" to="/admin/catalog/new">Add product</Link></PageHead>
      <Views label="Product status" value={values.status} onChange={(status) => set({ status })} views={VIEWS} counts={list.data?.counts} />
      <div className="admin-filters">
        <SearchBox label="Search name, brand, SKU or tag" value={values.q} onChange={(q) => set({ q })} />
        <Select label="Category" value={values.category} onChange={(v) => set({ category: v })} options={pick("All categories", options?.categories)} />
        <Select label="Brand" value={values.brand} onChange={(v) => set({ brand: v })} options={pick("All brands", options?.brands)} />
        <Select label="Family" value={values.family} onChange={(v) => set({ family: v })} options={[["", "All families"], ...(options?.families || []).map((f) => [f.key, f.name])]} />
        <Select label="Stock" value={values.stock} onChange={(v) => set({ stock: v })} options={[["", "Any stock"], ["ok", "In stock"], ["low", "Low stock"], ["out", "Out of stock"]]} />
        <Select label="Sort products" value={values.sort} onChange={(v) => set({ sort: v })} options={SORTS} />
        {active && <button type="button" className="text-button" onClick={clear}>Clear filters</button>}
      </div>
      <BulkBar selection={selection} noun={selection.ids.length === 1 ? "product" : "products"}>
        <button type="button" className="preset-btn" disabled={busy} onClick={() => bulk("active")}>Publish</button>
        <button type="button" className="preset-btn" disabled={busy} onClick={() => bulk("draft")}>Make draft</button>
        <button type="button" className="preset-btn" disabled={busy} onClick={() => bulk("archived")}>Archive</button>
        <button type="button" className="preset-btn" disabled={busy} onClick={() => { setCategory(""); setMoving(true); }}>Change category</button>
        <button type="button" className="preset-btn is-danger" disabled={busy} onClick={() => bulk("delete")}>Delete</button>
      </BulkBar>
      <ListBody list={list} noun="products" caption="Products" columns={columns} rowKey={(p) => p._id} selection={selection} selectLabel={(p) => p.name}
        filtered={active} onClear={clear} onPage={(page) => set({ page })}
        empty={<Empty title="No products yet"><p>Add the first one to open the shop.</p><Link className="button" to="/admin/catalog/new">Add product</Link></Empty>} />
      <Dialog open={moving} title={`Change the category of ${plural(selection.ids.length, "product")}`} onClose={() => setMoving(false)}>
        <form onSubmit={(e) => { e.preventDefault(); bulk("category", category); }}>
          <Field label="New category">{(p) => <input {...p} list="bulk-categories" value={category} onChange={(e) => setCategory(e.target.value)} maxLength={80} required />}</Field>
          <datalist id="bulk-categories">{(options?.categories || []).map((c) => <option key={c} value={c} />)}</datalist>
          <div className="admin-dialog-actions">
            <button type="button" className="button-secondary" onClick={() => setMoving(false)}>Cancel</button>
            <button type="submit" className="button" disabled={busy}>Change category</button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
