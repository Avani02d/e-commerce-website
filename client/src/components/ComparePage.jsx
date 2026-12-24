import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useCompare } from "../context/CompareContext.jsx";
import { productsApi } from "../services/api";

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
          Browse products <span>→</span>
        </Link>
      </main>
    );
  }

  return (
    <main className="page">
      <p className="eyebrow">Side-by-side comparison</p>
      <h1>Compare.</h1>
      <div className="admin-links">
        <Link className="text-button" to="/products">
          Add more products →
        </Link>
        <button className="text-button" onClick={clear}>
          Clear comparison
        </button>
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
                  {comparison.items.map((item) => (
                    <th key={item.id}>
                      <Link to={`/products/${item.id}`}>{item.name}</Link>
                      <button
                        className="compare-remove"
                        onClick={() => remove(item.id)}
                        aria-label={`Remove ${item.name} from comparison`}
                      >
                        Remove
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Category</td>
                  {comparison.items.map((item) => (
                    <td key={item.id}>{item.category}</td>
                  ))}
                </tr>
                <tr>
                  <td>Price</td>
                  {comparison.items.map((item) => (
                    <td key={item.id}>
                      <strong>₹{item.price.toLocaleString("en-IN")}</strong>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td>Availability</td>
                  {comparison.items.map((item) => (
                    <td key={item.id}>{item.stock > 0 ? `In stock (${item.stock})` : "Out of stock"}</td>
                  ))}
                </tr>
                <tr>
                  <td>Customer Rating</td>
                  {comparison.items.map((item) => (
                    <td key={item.id}>
                      {item.ratingCount > 0
                        ? `★ ${Number(item.ratingAverage).toFixed(1)} (${item.ratingCount})`
                        : "No reviews yet"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td>Description</td>
                  {comparison.items.map((item) => (
                    <td key={item.id}>{item.description || "—"}</td>
                  ))}
                </tr>
                <tr>
                  <td>Features</td>
                  {comparison.items.map((item) => (
                    <td key={item.id}>
                      {item.features?.length ? (
                        <ul className="compare-list">
                          {item.features.map((f) => (
                            <li key={f}>{f}</li>
                          ))}
                        </ul>
                      ) : (
                        "None listed"
                      )}
                    </td>
                  ))}
                </tr>
                {(comparison.specKeys || []).map((key) => (
                  <tr key={key}>
                    <td>{key}</td>
                    {comparison.items.map((item) => (
                      <td key={item.id}>{item.specs?.[key] || "—"}</td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td>Advantages</td>
                  {comparison.items.map((item) => (
                    <td key={item.id}>
                      {item.pros?.length ? (
                        <ul className="compare-list">
                          {item.pros.map((p) => (
                            <li key={p}>{p}</li>
                          ))}
                        </ul>
                      ) : (
                        "—"
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td>Considerations</td>
                  {comparison.items.map((item) => (
                    <td key={item.id}>
                      {item.cons?.length ? (
                        <ul className="compare-list">
                          {item.cons.map((c) => (
                            <li key={c}>{c}</li>
                          ))}
                        </ul>
                      ) : (
                        "—"
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td>Value Assessment</td>
                  {comparison.items.map((item) => (
                    <td key={item.id}>{item.valueForMoney}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
