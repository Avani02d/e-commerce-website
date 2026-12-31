import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import useDialogFocus from "../../hooks/useDialogFocus.js";
import usePresence from "../../hooks/usePresence.js";
import { getPrimaryImage } from "../../utils/productMedia.js";
import { IconChevronLeft, IconChevronRight, IconClose, IconPackage, IconSearch } from "../common/Icons.jsx";
import { useTitle } from "./adminHooks.js";
import { count, label } from "./format.js";

export function PageHead({ title, note, back, children }) {
  useTitle(title);
  return (
    <header className="admin-head">
      <div>
        {back && <Link className="admin-back" to={back.to}><IconChevronLeft size={15} /> {back.label}</Link>}
        <h1>{title}</h1>
        {note && <p>{note}</p>}
      </div>
      {children && <div className="admin-head-actions">{children}</div>}
    </header>
  );
}

const TONES = {
  good: ["active", "published", "delivered", "paid", "ok", "sent", "enabled"],
  warn: ["low", "pending", "flagged", "refund_pending", "draft", "scheduled", "processing", "waiting"],
  bad: ["out", "cancelled", "failed", "hidden", "expired"]
};
/** A status as a word with a colour, never a colour alone. */
export function Status({ value, children }) {
  const tone = Object.keys(TONES).find((key) => TONES[key].includes(value)) || "plain";
  return <span className={`admin-status is-${tone}`}>{children || label(value)}</span>;
}

/** Waits for a pause in typing before it searches. */
export function SearchBox({ value, onChange, label: text }) {
  const [draft, setDraft] = useState(value);
  const sent = useRef(value);
  const change = useRef(onChange);
  change.current = onChange;
  useEffect(() => {
    // Changed from outside, for example by "Clear filters".
    if (value !== sent.current) {
      sent.current = value;
      setDraft(value);
    }
  }, [value]);
  useEffect(() => {
    if (draft.trim() === sent.current) return undefined;
    const id = setTimeout(() => {
      sent.current = draft.trim();
      change.current(draft.trim());
    }, 300);
    return () => clearTimeout(id);
  }, [draft]);
  return (
    <div className="admin-search">
      <IconSearch size={16} />
      <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={text} aria-label={text} maxLength={120} />
    </div>
  );
}

export function Select({ label: text, value, onChange, options }) {
  return (
    <select className="admin-select" aria-label={text} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
  );
}

/** Switches between views of one list, each with its number of rows. */
export function Views({ label: text, value, onChange, views, counts }) {
  return (
    <div className="admin-views" role="group" aria-label={text}>
      {views.map(([key, name]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>
          {name}{counts && <span>{count(counts[key || "all"])}</span>}
        </button>
      ))}
    </div>
  );
}

export function Pager({ pagination, onPage, noun }) {
  if (!pagination?.total) return null;
  const { page, limit, total, totalPages } = pagination;
  const from = (page - 1) * limit + 1;
  return (
    <nav className="admin-pager" aria-label="Pages">
      <p>{total < from ? `${count(total)} ${noun}` : `${count(from)} to ${count(Math.min(total, page * limit))} of ${count(total)} ${noun}`}</p>
      {totalPages > 1 && (
        <div>
          <button type="button" className="icon-btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><IconChevronLeft size={17} /></button>
          <span>Page {count(page)} of {count(totalPages)}</span>
          <button type="button" className="icon-btn" disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Next page"><IconChevronRight size={17} /></button>
        </div>
      )}
    </nav>
  );
}

export function Empty({ title, children }) {
  return <div className="admin-empty"><h2>{title}</h2>{children}</div>;
}

export function Failed({ message, onRetry }) {
  return (
    <div className="admin-empty" role="alert">
      <h2>This could not be loaded</h2>
      <p>{message}</p>
      <button type="button" className="button-secondary" onClick={onRetry}>Try again</button>
    </div>
  );
}

export function Loading({ rows = 6, label: text = "Loading" }) {
  return (
    <div className="admin-loading" role="status" aria-label={text}>
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton-block" />)}
    </div>
  );
}

/**
 * The one table of the admin area. Columns: { key, head, cell(row), align, main }.
 * On phones each row becomes a block, and every value carries its column's name.
 */
export function Table({ caption, columns, rows, rowKey, selection, selectLabel, busy }) {
  const all = useRef(null);
  useEffect(() => {
    if (all.current) all.current.indeterminate = Boolean(selection?.some);
  });
  return (
    <div className="admin-table-wrap" aria-busy={busy || undefined}>
      <table className="admin-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {selection && <th className="is-check"><input ref={all} type="checkbox" checked={selection.all} onChange={selection.toggleAll} aria-label="Select all on this page" /></th>}
            {columns.map((c) => <th key={c.key} scope="col" className={c.align === "end" ? "is-end" : undefined}>{c.hideHead ? <span className="sr-only">{c.head}</span> : c.head}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const id = rowKey(row);
            return (
              <tr key={id} className={selection?.has(id) ? "is-picked" : undefined}>
                {selection && <td className="is-check"><input type="checkbox" checked={selection.has(id)} onChange={() => selection.toggle(id)} aria-label={`Select ${selectLabel(row)}`} /></td>}
                {columns.map((c) => (
                  <td key={c.key} data-head={c.hideHead || c.main ? undefined : c.head} className={[c.align === "end" && "is-end", c.main && "is-main"].filter(Boolean).join(" ") || undefined}>{c.cell(row)}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Table, first load, failure and "nothing here" in one place, so every list behaves the same. */
export function ListBody({ list, empty, filtered, onClear, noun, onPage, ...table }) {
  if (!list.data) return list.error ? <Failed message={list.error} onRetry={list.reload} /> : <Loading label={`Loading ${noun}`} />;
  const { items, pagination } = list.data;
  return (
    <>
      {list.error && <p className="form-error" role="alert">{list.error} <button type="button" className="text-button" onClick={list.reload}>Try again</button></p>}
      {items.length ? <Table rows={items} busy={list.loading} {...table} />
        : filtered || pagination?.total > 0
          ? <Empty title={`No ${noun} match`}><p>Try other words or fewer filters.</p><button type="button" className="button-secondary" onClick={onClear}>Clear filters</button></Empty>
          : empty}
      <Pager pagination={pagination} onPage={onPage} noun={noun} />
    </>
  );
}

/** Actions for the ticked rows. Takes the place of nothing: it appears above the list and sticks while scrolling. */
export function BulkBar({ selection, noun, children }) {
  if (!selection.ids.length) return null;
  return (
    <div className="admin-bulk" role="region" aria-label="Actions for selected rows">
      <strong aria-live="polite">{count(selection.ids.length)} {noun} selected</strong>
      {children}
      <button type="button" className="text-button" onClick={selection.clear}>Clear selection</button>
    </div>
  );
}

export function Thumb({ product }) {
  const image = getPrimaryImage(product);
  const small = image?.widths?.length ? image.url.replace(/-\d+\.webp$/, `-${Math.min(...image.widths)}.webp`) : image?.url;
  return <span className="admin-thumb">{small ? <img src={small} alt="" loading="lazy" width="44" height="44" /> : <IconPackage size={18} />}</span>;
}

/** A labelled control with its hint and error tied to it. The child gets the ids it needs. */
export function Field({ label: text, hint, error, optional, wide, children }) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`admin-field${wide ? " is-wide" : ""}`}>
      <label htmlFor={id}>{text}{optional && <span> (optional)</span>}</label>
      {children({ id, "aria-describedby": described, "aria-invalid": error ? true : undefined })}
      {hint && <p id={`${id}-hint`} className="admin-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="form-error-inline">{error}</p>}
    </div>
  );
}

export function Dialog({ open, title, onClose, children }) {
  const { mounted, layer } = usePresence(open, 160);
  const ref = useDialogFocus(open, onClose);
  const id = useId();
  if (!mounted) return null;
  return (
    <div className="modal-backdrop" {...layer} role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className="admin-dialog" role="dialog" aria-modal="true" aria-labelledby={id}>
        <div className="admin-dialog-head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><IconClose size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
