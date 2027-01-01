import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCompare } from "../context/CompareContext.jsx";
import { useMotion } from "../context/MotionContext.jsx";
import useTableFlip from "../hooks/useTableFlip.js";
import { productsApi } from "../services/api";
import { getPrimaryImage, getProductGallery, isWaitingForImages, responsiveImage } from "../utils/productMedia.js";
import { listWords, rankByPriorities } from "../utils/comparison.js";
import ImagePlaceholder from "../components/product/ImagePlaceholder.jsx";
import { IconArrowRight, IconStar } from "../components/common/Icons.jsx";
import "../styles/compare.css";
import { rupees } from "../utils/money.js";

const VIEW_NAMES = ["Main picture", "Second picture", "In use"];
const money = rupees;
const differ = (values) => new Set(values.map(String)).size > 1;

export default function ComparePage() {
  const { items, remove, clear, replace } = useCompare();
  const { reduced } = useMotion();
  const [params, setParams] = useSearchParams();
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [chosen, setChosen] = useState([]);
  const [view, setView] = useState(0);
  const tableRef = useTableFlip(reduced);
  const headingRef = useRef(null);

  // A shared link decides once, on arrival. After that the address follows the selection.
  const sharedIds = useRef((params.get("ids") || "").split(",").filter(Boolean).slice(0, 4));
  useEffect(() => {
    const ids = sharedIds.current;
    sharedIds.current = [];
    if (ids.length > 1 && ids.join() !== items.map((i) => i.id).join()) {
      replace(ids.map((id) => items.find((i) => String(i.id) === id) || { id, name: "" }));
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const idList = items.map((item) => String(item.id)).join(",");
  useEffect(() => {
    if (sharedIds.current.length) return;
    if ((params.get("ids") || "") !== idList) setParams(idList ? { ids: idList } : {}, { replace: true });
  }, [idList]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const ids = idList.split(",").filter(Boolean);
    setError("");
    if (ids.length < 2) { setComparison(null); setLoading(false); return undefined; }
    let active = true;
    setLoading(true);
    productsApi
      .compare(ids)
      .then((data) => {
        if (!active) return;
        setComparison(data);
        // A link only carries identifiers, and a product may have been deleted since it was stored.
        if (data.items.length !== ids.length || items.some((i) => !i.name)) replace(data.items);
      })
      .catch((err) => { if (active) { setComparison(null); setError(err.message); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [idList]); // eslint-disable-line react-hooks/exhaustive-deps

  // A removed column leaves at once; the server's new answer follows.
  const columns = useMemo(
    () => (comparison?.items || []).filter((c) => items.some((i) => String(i.id) === String(c.id))),
    [comparison, items]
  );
  const priorities = comparison?.priorities || [];
  const picked = chosen.filter((key) => priorities.some((p) => p.key === key));
  const match = rankByPriorities(priorities, picked, columns.map((c) => c.id));

  if (items.length < 2) {
    return (
      <main className="page empty">
        <h1>Select 2 to 4 products.</h1>
        <p>Choose “Compare” on any product. Products of one kind, such as headphones, can be compared value by value.</p>
        <Link className="button" to="/products">
          Browse products <IconArrowRight size={16} />
        </Link>
      </main>
    );
  }

  const nameOf = (id) => columns.find((c) => c.id === id)?.name;
  const cell = (row, id, props = {}) => ({ role: "cell", "data-cell": `${row}|${id}`, "data-name": nameOf(id), key: id, ...props });
  const galleries = columns.map((c) => getProductGallery(c));
  const views = Math.max(0, ...galleries.map((g) => g.length));
  const withRatings = columns.some((c) => c.ratingCount > 0);

  const rows = [
    ...(comparison?.rows || []).map((row) => {
      const cells = columns.map((c) => row.cells.find((x) => x.id === c.id));
      return {
        key: row.key, label: row.label, differs: differ(cells.map((c) => c?.text)),
        render: (item, i) => {
          const best = row.bestIds.includes(item.id) && row.type === "number";
          return (
            <span className={cells[i]?.listed ? (best ? "value-best" : "") : "value-unknown"}>
              {cells[i]?.text}
              {best && <small>{row.better === "more" ? "highest" : "lowest"}</small>}
            </span>
          );
        }
      };
    }),
    {
      key: "stock", label: "Availability", differs: differ(columns.map((c) => c.stock > 0)),
      render: (item) => (
        <span className={`stock-pill ${item.stock < 1 ? "out" : item.stock <= 5 ? "low" : "in"}`}>
          {item.stock > 0 ? `${item.stock} in stock` : "Out of stock"}
        </span>
      )
    },
    withRatings && {
      key: "rating", label: "Customer reviews", differs: true,
      render: (item) => item.ratingCount > 0
        ? <span className="rating-pill"><IconStar size={13} filled /> {Number(item.ratingAverage).toFixed(1)} ({item.ratingCount})</span>
        : <span className="value-unknown">No reviews yet</span>
    },
    { key: "features", label: "Features", differs: true, render: (item) => <TextList lines={item.features} empty="Not listed" /> },
    { key: "pros", label: "Advantages here", differs: true, render: (item) => <TextList lines={item.pros} empty="None in these values" /> },
    { key: "cons", label: "Drawbacks here", differs: true, render: (item) => <TextList lines={item.cons} empty="None in these values" /> },
    { key: "value", label: "Value for money", differs: true, render: (item) => item.valueForMoney }
  ].filter(Boolean);
  const visible = onlyDifferences ? rows.filter((r) => r.differs) : rows;

  return (
    <main className="page compare-page">
      <h1 ref={headingRef} tabIndex={-1}>{comparison?.familyName ? `Compare ${comparison.familyName.toLowerCase()}` : "Compare"}</h1>
      <div className="admin-links">
        {items.length < 4 && (
          <Link className="text-button" to={comparison?.family ? `/products?family=${comparison.family}` : "/products"}>
            {comparison?.familyName ? `Add more ${comparison.familyName.toLowerCase()}` : "Add more products"}
          </Link>
        )}
        <button type="button" className="text-button" onClick={clear}>Clear comparison</button>
      </div>
      {error && <p className="form-error">{error}</p>}
      {loading && !comparison && <p className="lede" role="status">Building comparison…</p>}

      {comparison && columns.length > 1 && (
        <>
          <p className="compare-intro">
            {comparison.summary}
            {comparison.mode === "openai-grounded" && <small> Written by AI from the values below.</small>}
          </p>

          {priorities.length > 0 && (
            <section className="compare-priorities" aria-labelledby="priorities-title">
              <h2 id="priorities-title">What matters most to you?</h2>
              <div className="priority-options">
                {priorities.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    className="suggest-chip"
                    aria-pressed={picked.includes(p.key)}
                    onClick={() => setChosen((now) => (now.includes(p.key) ? now.filter((k) => k !== p.key) : [...now, p.key]))}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div aria-live="polite" className="priority-result">
                {match ? (
                  <>
                    <p>
                      <strong>{listWords(match.bestIds.map(nameOf))}</strong> {match.bestIds.length > 1 ? "match" : "matches"} your choice best: {listWords(match.labels.map((l) => l.toLowerCase()))}.
                    </p>
                    <details>
                      <summary>How this is worked out</summary>
                      <p>For each choice, the strongest of these products gets 100 points and the weakest gets 0. The result is the average. It only ranks these {columns.length} products.</p>
                      <ul>
                        {match.ranking.map((r) => (
                          <li key={r.id}>
                            {nameOf(r.id)}: {r.score} ({r.parts.map((p) => `${p.label.toLowerCase()} ${p.unknown ? "not listed, 0" : p.score}`).join(", ")})
                            {columns.find((c) => c.id === r.id)?.stock < 1 ? ". Out of stock" : ""}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </>
                ) : <p>Choose one or more, and we show which of these fits best.</p>}
              </div>
            </section>
          )}

          <div className="compare-controls">
            <label className="filter-check-chip">
              <input type="checkbox" checked={onlyDifferences} onChange={(e) => setOnlyDifferences(e.target.checked)} />
              <span>Show differences only</span>
            </label>
            {views > 1 && (
              <div className="compare-views" role="group" aria-label="Picture shown for all products">
                {Array.from({ length: views }, (_, i) => (
                  <button key={i} type="button" aria-pressed={view === i} onClick={() => setView(i)}>{VIEW_NAMES[i] || `Picture ${i + 1}`}</button>
                ))}
              </div>
            )}
          </div>

          <div className="compare-scroll" tabIndex={0} role="region" aria-label="Comparison table" aria-busy={loading}>
            <table ref={tableRef} className="compare-table" role="table" style={{ "--columns": columns.length }}>
              <thead role="rowgroup">
                <tr role="row">
                  <td role="cell" className="compare-corner" />
                  {columns.map((item, i) => {
                    const img = galleries[i][Math.min(view, galleries[i].length - 1)] || getPrimaryImage(item);
                    return (
                      <td {...cell("photo", item.id, { className: "compare-head-cell" })}>
                        <Link to={`/products/${item.id}`} aria-label={item.name} tabIndex={-1}>
                          {img
                            ? <img key={img.url} {...responsiveImage(img, "(min-width: 900px) 260px, 45vw")} alt={img.alt || item.name} width="800" height="800" className="compare-photo" />
                            : isWaitingForImages(item) && <ImagePlaceholder name={item.name} />}
                        </Link>
                        <button
                          type="button"
                          className="compare-remove"
                          onClick={() => { remove(items.find((x) => String(x.id) === item.id)?.id); headingRef.current?.focus({ preventScroll: true }); }}
                          aria-label={`Remove ${item.name} from comparison`}
                        >
                          Remove
                        </button>
                      </td>
                    );
                  })}
                </tr>
                <tr role="row" className="compare-names">
                  <th role="columnheader" scope="col" className="compare-corner"><span className="sr-only">Property</span></th>
                  {columns.map((item) => (
                    <th {...cell("name", item.id, { role: "columnheader", scope: "col", "data-sticky": "" })}>
                      <Link to={`/products/${item.id}`}>{item.name}</Link>
                      <strong className="compare-price">{money(item.price)}</strong>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody role="rowgroup">
                {visible.map((row) => (
                  <tr key={row.key} role="row" className={row.differs ? "compare-diff" : ""}>
                    <th role="rowheader" scope="row" data-cell={`${row.key}|label`}>{row.label}</th>
                    {columns.map((item, i) => <td {...cell(row.key, item.id)}>{row.render(item, i)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="compare-legend">
            Rows where the products differ are shaded.
            {columns.some((c) => c.demoSpecs) && " These products are fictional and their specifications are made up for this demo shop."}
          </p>
        </>
      )}
    </main>
  );
}

function TextList({ lines, empty }) {
  if (!lines?.length) return <span className="value-unknown">{empty}</span>;
  return <ul className="compare-list">{lines.map((line) => <li key={line}>{line}</li>)}</ul>;
}
