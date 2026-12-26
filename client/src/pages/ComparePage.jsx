import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useCompare } from "../context/CompareContext.jsx";
import { productsApi } from "../services/api";
import { getPrimaryImage } from "../utils/productMedia.js";
import { IconArrowRight, IconStar } from "../components/common/Icons.jsx";

function valuesDiffer(list) {
  return new Set(list.map((v) => String(v ?? ""))).size > 1;
}

export default function ComparePage() {
  const { items, remove, clear } = useCompare();
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (items.length < 2) {
      setComparison(null);
      setError("");
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    productsApi
      .compare(items.map((item) => String(item.id)))
      .then((data) => {
        if (active) setComparison(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [items]);

  if (items.length < 2) {
    return (
      <main className="page empty">
        <p className="eyebrow">Product comparison</p>
        <h1>Select 2 to 4 products.</h1>
        <p>Use the Compare button on product cards to see specifications, pros/cons, and value side-by-side.</p>
        <Link className="button" to="/products">
          Browse products <IconArrowRight size={16} />
        </Link>
      </main>
    );
  }

  const cmpItems = comparison?.items || [];
  const priceDiffers = valuesDiffer(cmpItems.map((i) => i.price));
  const categoryDiffers = valuesDiffer(cmpItems.map((i) => i.category));

  return (
    <main className="page">
      <p className="eyebrow">Side-by-side comparison</p>
      <h1>Compare.</h1>
      <div className="admin-links">
        <Link className="text-button" to="/products">Add more products →</Link>
        <button className="text-button" onClick={clear}>Clear comparison</button>
      </div>
      {loading && <p className="lede">Building comparison…</p>}
      {error && <p className="form-error">{error}</p>}
      {comparison && (
        <>
          <div className="compare-summary">
            <span className="match-chip">
              {comparison.mode === "openai-grounded" ? "AI-grounded summary" : "Catalog-grounded summary"}
            </span>
            <p>{comparison.summary}</p>
          </div>
          <div className="compare-scroll">
            <table className="compare-table">
              <thead>
                <tr>
                  <th>Attribute</th>
                  {cmpItems.map((item) => {
                    const img = getPrimaryImage(item);
                    return (
                      <th key={item.id} className="compare-head-cell">
                        <Link to={`/products/${item.id}`} className="compare-product-head">
                          {img && <img src={img.url} alt={item.name} className="compare-thumb" />}
                          <span>{item.name}</span>
                        </Link>
                        <button
                          className="compare-remove"
                          onClick={() => remove(item.id)}
                          aria-label={`Remove ${item.name} from comparison`}
                        >
                          Remove
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                <tr className={categoryDiffers ? "compare-diff" : ""}>
                  <td>Category</td>
                  {cmpItems.map((item) => <td key={item.id}>{item.category}</td>)}
                </tr>
                <tr className={priceDiffers ? "compare-diff" : ""}>
                  <td>Price</td>
                  {cmpItems.map((item) => (
                    <td key={item.id}><strong>₹{item.price.toLocaleString("en-IN")}</strong></td>
                  ))}
                </tr>
                <tr>
                  <td>Availability</td>
                  {cmpItems.map((item) => (
                    <td key={item.id}>
                      <span className={`stock-pill ${item.stock < 1 ? "out" : item.stock <= 5 ? "low" : "in"}`}>
                        {item.stock > 0 ? `In stock (${item.stock})` : "Out of stock"}
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td>Customer Rating</td>
                  {cmpItems.map((item) => (
                    <td key={item.id}>
                      {item.ratingCount > 0 ? (
                        <span className="rating-pill"><IconStar size={13} filled /> {Number(item.ratingAverage).toFixed(1)} ({item.ratingCount})</span>
                      ) : "No reviews yet"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td>Description</td>
                  {cmpItems.map((item) => <td key={item.id}>{item.description || "—"}</td>)}
                </tr>
                <tr>
                  <td>Features</td>
                  {cmpItems.map((item) => (
                    <td key={item.id}>
                      {item.features?.length ? (
                        <ul className="compare-list">
                          {item.features.map((f) => <li key={f}>{f}</li>)}
                        </ul>
                      ) : "None listed"}
                    </td>
                  ))}
                </tr>
                {(comparison.specKeys || []).map((key) => {
                  const differs = valuesDiffer(cmpItems.map((i) => i.specs?.[key] || "—"));
                  return (
                    <tr key={key} className={differs ? "compare-diff" : ""}>
                      <td>{key}</td>
                      {cmpItems.map((item) => <td key={item.id}>{item.specs?.[key] || "—"}</td>)}
                    </tr>
                  );
                })}
                <tr>
                  <td>Advantages</td>
                  {cmpItems.map((item) => (
                    <td key={item.id}>
                      {item.pros?.length ? (
                        <ul className="compare-list">{item.pros.map((p) => <li key={p}>{p}</li>)}</ul>
                      ) : "—"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td>Considerations</td>
                  {cmpItems.map((item) => (
                    <td key={item.id}>
                      {item.cons?.length ? (
                        <ul className="compare-list">{item.cons.map((c) => <li key={c}>{c}</li>)}</ul>
                      ) : "—"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td>Value Assessment</td>
                  {cmpItems.map((item) => <td key={item.id}>{item.valueForMoney}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
