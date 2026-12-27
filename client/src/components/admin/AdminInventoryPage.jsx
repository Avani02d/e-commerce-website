import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useToast } from "../../context/ToastContext.jsx";
import { useAdminApi, useAdminArea, useAdminData, useFilters, useSelection } from "./adminHooks.js";
import { asDateTime, count, label, orderRef, plural, rupees } from "./format.js";
import { BulkBar, Dialog, Empty, Field, ListBody, PageHead, SearchBox, Select, Status, Thumb, Views } from "./ui.jsx";

const keyOf = (row) => `${row.productId}:${row.variantId || ""}`;
const REASONS = [["restock", "Restock: new goods arrived"], ["correction", "Correction: counted again"], ["return", "Return: a customer sent it back"], ["damage", "Damage: cannot be sold"]];

/** Changes the stock of one or several rows with one reason. Rows the server refuses stay open with the cause. */
function StockDialog({ rows, open, onClose, onDone }) {
  const api = useAdminApi();
  const toast = useToast();
  const [mode, setMode] = useState("add");
  const [reason, setReason] = useState("restock");
  const [note, setNote] = useState("");
  const [amounts, setAmounts] = useState({});
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const filled = rows.filter((row) => (amounts[keyOf(row)] ?? "").trim() !== "");
    const found = {};
    for (const row of filled) {
      const text = amounts[keyOf(row)].trim();
      const value = Number(text);
      if (!/^[+-]?\d+$/.test(text) || (mode === "set" && value < 0)) found[keyOf(row)] = mode === "set" ? "0 or more" : "Whole number";
      else if (mode === "add" && value === 0) found[keyOf(row)] = "Not 0";
      else if (mode === "add" && row.stock + value < 0) found[keyOf(row)] = `Only ${count(row.stock)} there`;
    }
    setErrors(found);
    setFailure(filled.length ? "" : "Enter a number for at least one item.");
    if (!filled.length || Object.keys(found).length) return;
    setBusy(true);
    try {
      const { results, changed, failed } = await api.send("POST", "/admin/inventory/adjust", {
        reason, note, items: filled.map((row) => ({ productId: row.productId, variantId: row.variantId, mode, value: Number(amounts[keyOf(row)]) }))
      });
      if (changed) toast.success(`Stock of ${plural(changed, "item")} updated`);
      else if (!failed) toast.info("Those items already have this stock");
      onDone();
      if (failed) {
        const bad = results.filter((r) => !r.ok);
        setErrors(Object.fromEntries(bad.map((r) => [keyOf(r), r.message])));
        setAmounts(Object.fromEntries(bad.map((r) => [keyOf(r), amounts[keyOf(r)]])));
        setFailure(`${plural(failed, "item")} could not be changed.`);
      } else onClose();
    } catch (error) {
      setFailure(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} title={rows.length === 1 ? `Stock of ${[rows[0].name, rows[0].variantName].filter(Boolean).join(", ")}` : `Stock of ${plural(rows.length, "item")}`} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="admin-fields">
          <Field label="Change">{(aria) => <select {...aria} value={mode} onChange={(e) => { setMode(e.target.value); setErrors({}); }}><option value="add">Add or remove pieces</option><option value="set">Set to an exact number</option></select>}</Field>
          <Field label="Reason">{(aria) => <select {...aria} value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>}</Field>
          {rows.length > 1 && <Field label="Same number for all" optional wide>{(aria) => <input {...aria} inputMode="text" onChange={(e) => setAmounts(Object.fromEntries(rows.map((r) => [keyOf(r), e.target.value])))} />}</Field>}
        </div>
        <ul className="admin-lines">
          {rows.map((row) => {
            const key = keyOf(row);
            const name = [row.name, row.variantName].filter(Boolean).join(", ");
            return (
              <li key={key} className="admin-line">
                <div>{name}<small>{count(row.stock)} in stock</small>{errors[key] && <small className="form-error-inline" id={`stock-${key}`}>{errors[key]}</small>}</div>
                <input value={amounts[key] ?? ""} onChange={(e) => setAmounts({ ...amounts, [key]: e.target.value })} placeholder={mode === "add" ? "+10 or -2" : String(row.stock)} inputMode="text"
                  aria-label={`${mode === "add" ? "Pieces to add to" : "New stock of"} ${name}`} aria-invalid={errors[key] ? true : undefined} aria-describedby={errors[key] ? `stock-${key}` : undefined} />
              </li>
            );
          })}
        </ul>
        <Field label="Note" hint="Shown in the history, for example a delivery number." optional>{(aria) => <input {...aria} maxLength={240} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        <div role="alert">{failure && <p className="form-error">{failure}</p>}</div>
        <div className="admin-dialog-actions">
          <button type="button" className="button-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="button" disabled={busy}>{busy ? "Saving…" : "Update stock"}</button>
        </div>
      </form>
    </Dialog>
  );
}

const STOCK = { q: "", category: "", state: "", sort: "stock-low" };

function Stock() {
  const { refreshTodo } = useAdminArea();
  const { values, set, active, clear } = useFilters(STOCK);
  const list = useAdminData("/admin/inventory", values);
  const { data: options } = useAdminData("/admin/products/options");
  const rows = list.data?.items || [];
  const selection = useSelection(rows.map(keyOf));
  // The rows are kept as they were when the dialog opened, and it starts empty each time.
  const [editing, setEditing] = useState({ id: 0, rows: [], open: false });
  const edit = (chosen) => setEditing((current) => ({ id: current.id + 1, rows: chosen, open: true }));
  const summary = list.data?.summary;

  const columns = [
    { key: "name", head: "Item", main: true, cell: (r) => <div className="admin-product"><Thumb product={r} /><div><Link to={`/admin/catalog/${r.productId}`}>{r.name}</Link><small>{[r.variantName, r.sku].filter(Boolean).join(" · ") || r.category}</small></div></div> },
    { key: "state", head: "State", cell: (r) => <span><Status value={r.state} /> {r.status === "draft" && <Status value="draft" />}</span> },
    { key: "stock", head: "In stock", align: "end", cell: (r) => <strong>{count(r.stock)}</strong> },
    { key: "threshold", head: "Alert at", align: "end", cell: (r) => count(r.threshold) },
    { key: "price", head: "Price", align: "end", cell: (r) => rupees(r.price) },
    { key: "actions", head: "Actions", hideHead: true, align: "end", cell: (r) => {
      const name = [r.name, r.variantName].filter(Boolean).join(", ");
      return <div className="admin-row-actions">
        <Link className="text-button" to={`/admin/inventory?view=history&product=${r.productId}`} aria-label={`History of ${name}`}>History</Link>
        <button type="button" className="text-button" onClick={() => edit([r])} aria-label={`Change stock of ${name}`}>Change stock</button>
      </div>;
    } }
  ];
  return (
    <>
      {summary && (
        <dl className="admin-figures">
          <div><dt>In stock</dt><dd>{plural(summary.units, "piece")}</dd></div>
          <div><dt>Worth</dt><dd>{rupees(summary.value)}<small>At today's selling prices</small></dd></div>
          <div><dt>Low stock</dt><dd>{plural(summary.low, "item")}</dd></div>
          <div><dt>Out of stock</dt><dd>{plural(summary.out, "item")}</dd></div>
        </dl>
      )}
      <div className="admin-filters">
        <SearchBox label="Search product, option or SKU" value={values.q} onChange={(q) => set({ q })} />
        <Select label="State" value={values.state} onChange={(state) => set({ state })} options={[["", "Any stock"], ["out", "Out of stock"], ["low", "Low stock"], ["ok", "In stock"]]} />
        <Select label="Category" value={values.category} onChange={(category) => set({ category })} options={[["", "All categories"], ...(options?.categories || []).map((c) => [c, c])]} />
        <Select label="Sort stock" value={values.sort} onChange={(sort) => set({ sort })} options={[["stock-low", "Least stock"], ["stock-high", "Most stock"], ["name", "Name A to Z"], ["updated", "Changed last"]]} />
        {active && <button type="button" className="text-button" onClick={clear}>Clear filters</button>}
      </div>
      <BulkBar selection={selection} noun={selection.ids.length === 1 ? "item" : "items"}>
        <button type="button" className="preset-btn" onClick={() => edit(rows.filter((r) => selection.has(keyOf(r))))}>Change stock</button>
      </BulkBar>
      <ListBody list={list} noun="items" caption="Stock of every product and option" columns={columns} rowKey={keyOf} selection={selection} selectLabel={(r) => [r.name, r.variantName].filter(Boolean).join(", ")}
        filtered={active} onClear={clear} onPage={(page) => set({ page })} empty={<Empty title="No products yet"><Link className="button" to="/admin/catalog/new">Add product</Link></Empty>} />
      {editing.id > 0 && <StockDialog key={editing.id} rows={editing.rows} open={editing.open} onClose={() => setEditing((c) => ({ ...c, open: false }))} onDone={() => { selection.clear(); list.reload(); refreshTodo(); }} />}
    </>
  );
}

const HISTORY = { q: "", type: "", product: "" };
const TYPES = ["initial", "restock", "correction", "damage", "return", "edit", "order", "cancellation"];

function History() {
  const { values, set, active, clear } = useFilters(HISTORY);
  const list = useAdminData("/admin/inventory/movements", values);
  const columns = [
    { key: "name", head: "Item", main: true, cell: (m) => <div><Link to={`/admin/catalog/${m.product}`}>{m.productName}</Link>{m.variantName && <small>{m.variantName}</small>}</div> },
    { key: "date", head: "When", cell: (m) => asDateTime(m.createdAt) },
    { key: "type", head: "Reason", cell: (m) => <span>{m.order ? <Link className="text-button" to={`/admin/orders/${m.order}`}>{label(m.type)} {orderRef(m.order)}</Link> : label(m.type)}{m.note && <small> {m.note}</small>}</span> },
    { key: "delta", head: "Change", align: "end", cell: (m) => <strong>{m.delta > 0 ? "+" : "−"}{count(Math.abs(m.delta))}</strong> },
    { key: "after", head: "Stock after", align: "end", cell: (m) => count(m.stockAfter) },
    { key: "actor", head: "By", cell: (m) => m.actorEmail || "Automatic" }
  ];
  return (
    <>
      <div className="admin-filters">
        <SearchBox label="Search product or option" value={values.q} onChange={(q) => set({ q })} />
        <Select label="Reason" value={values.type} onChange={(type) => set({ type })} options={[["", "Any reason"], ...TYPES.map((t) => [t, label(t)])]} />
        {active && <button type="button" className="text-button" onClick={clear}>{values.product ? "Show all products" : "Clear filters"}</button>}
      </div>
      <ListBody list={list} noun="changes" caption="Stock changes, newest first" columns={columns} rowKey={(m) => m._id} filtered={active} onClear={clear} onPage={(page) => set({ page })}
        empty={<Empty title="No stock changes yet"><p>Sales, cancellations and changes made here are listed from now on.</p></Empty>} />
    </>
  );
}

export default function AdminInventoryPage() {
  const [params, setParams] = useSearchParams();
  const history = params.get("view") === "history";
  return (
    <>
      <PageHead title="Inventory" />
      <Views label="Inventory view" value={history ? "history" : ""} onChange={(view) => setParams(view ? { view } : {})} views={[["", "Stock"], ["history", "History"]]} />
      {history ? <History /> : <Stock />}
    </>
  );
}
