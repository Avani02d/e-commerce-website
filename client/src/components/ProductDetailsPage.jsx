import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { useCompare } from "../context/CompareContext.jsx";
import { useWishlist } from "../context/WishlistContext.jsx";
import ReviewSection from "./ReviewSection.jsx";
import { productsApi, recommendationsApi } from "../services/api";

function getTone(product) {
  if (product?.tone) return product.tone;
  const cat = (product?.category || "").toLowerCase();
  if (cat.includes("foot") || cat.includes("shoe")) return "violet";
  if (cat.includes("access") || cat.includes("bag") || cat.includes("sleeve")) return "sunset";
  if (cat.includes("elec") || cat.includes("audio")) return "violet";
  return "ocean";
}

function saveLocalRecentView(productId) {
  try {
    const raw = localStorage.getItem("shopwise-recent");
    const parsed = raw ? JSON.parse(raw) : [];
    const next = [productId, ...(Array.isArray(parsed) ? parsed : []).filter((id) => id !== productId)].slice(0, 8);
    localStorage.setItem("shopwise-recent", JSON.stringify(next));
  } catch {
    // Ignore storage errors cleanly.
  }
}

export default function ProductDetailsPage() {
  const { id } = useParams();
  const { session } = useAuth();
  const { add } = useCart();
  const { toggle, has } = useWishlist();
  const { toggle: toggleCompare, has: isComparing } = useCompare();
  const [product, setProduct] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  useEffect(() => {
    setActiveImageIdx(0);
    let active = true;
    setLoading(true);
    setError("");
    productsApi
      .get(id)
      .then((item) => {
        if (!active) return;
        setProduct(item);
        saveLocalRecentView(String(item.id));
        if (session?.token && item._id) {
          recommendationsApi.recordView(session.token, String(item._id)).catch(() => {});
        }
        productsApi
          .similar(String(item.id))
          .then((list) => {
            if (active) setSimilar(list);
          })
          .catch(() => {});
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
  }, [id, session?.token]);

  if (loading) {
    return (
      <main className="page" aria-busy="true" aria-label="Loading product">
        <section className="detail-grid">
          <div className="detail-gallery">
            <div className="detail-image skeleton-block" />
          </div>
          <div className="detail-copy">
            <div className="skeleton-line short" />
            <div className="skeleton-line wide" style={{ height: 42, marginTop: 12 }} />
            <div className="skeleton-line wide" style={{ marginTop: 16 }} />
            <div className="skeleton-line wide" style={{ width: "60%", marginTop: 8 }} />
            <div className="skeleton-line price" style={{ height: 28, marginTop: 20, width: 96 }} />
          </div>
        </section>
      </main>
    );
  }
  if (error || !product) {
    return (
      <main className="page empty">
        <h1>{error || "Product not found."}</h1>
        <Link className="button" to="/products">Back to products <span>→</span></Link>
      </main>
    );
  }

  const outOfStock = Number.isFinite(product.stock) && product.stock < 1;
  const specsEntries =
    product.specs && typeof product.specs === "object" ? Object.entries(product.specs) : [];
  const galleryImages = Array.isArray(product.images) && product.images.length
    ? product.images
    : product.image
      ? [{ url: product.image, alt: product.name, _id: "primary" }]
      : [];
  const currentImg = galleryImages[activeImageIdx] || galleryImages[0] || null;

  return (
    <main className="page">
      <section className="detail-grid">
        <div className="detail-gallery">
          {currentImg ? (
            <div className="detail-image has-photo">
              <img src={currentImg.url} alt={currentImg.alt || product.name} loading="eager" />
            </div>
          ) : (
            <div className={`detail-image ${getTone(product)}`}>
              <span>{product.category}</span>
              <strong>{product.name}</strong>
            </div>
          )}
          {galleryImages.length > 1 && (
            <div className="gallery-thumbs" role="group" aria-label="Product image gallery">
              {galleryImages.map((img, idx) => (
                <button
                  type="button"
                  key={img._id || img.url}
                  className={`gallery-thumb ${idx === activeImageIdx ? "active" : ""}`}
                  onClick={() => setActiveImageIdx(idx)}
                  aria-label={`View image ${idx + 1} of ${galleryImages.length}`}
                  aria-pressed={idx === activeImageIdx}
                >
                  <img src={img.url} alt={img.alt || `${product.name} ${idx + 1}`} loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="detail-copy">
          <p className="eyebrow">{product.category}</p>
          <h1>{product.name}</h1>
          <p className="detail-description">
            {product.description || "A considered everyday essential, selected for quality, comfort, and a little extra joy."}
          </p>
          <strong className="detail-price">₹{product.price.toLocaleString("en-IN")}</strong>
          {product.ratingCount > 0 && (
            <p className="rec-reason">★ {Number(product.ratingAverage).toFixed(1)} · {product.ratingCount} review(s)</p>
          )}
          <p className="lede">
            {outOfStock ? "Currently out of stock" : `${product.stock} available`}
          </p>
          {product.features?.length > 0 && (
            <ul className="feature-list">
              {product.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}
          {specsEntries.length > 0 && (
            <dl className="spec-list">
              {specsEntries.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="detail-actions">
            <button className="button" onClick={() => add(product)} disabled={outOfStock}>
              {outOfStock ? "Sold out" : "Add to cart"} <span>→</span>
            </button>
            <button className="text-button" onClick={() => toggle(product)}>
              {has(product.id) ? "♥ Saved" : "♡ Save to wishlist"}
            </button>
            <button className="text-button" onClick={() => toggleCompare(product)}>
              {isComparing(product.id) ? "✓ Comparing" : "+ Compare"}
            </button>
          </div>
        </div>
      </section>

      <ReviewSection
        productId={String(product._id || product.id)}
        onSummaryChange={(summary) =>
          setProduct((current) =>
            current ? { ...current, ratingAverage: summary.average, ratingCount: summary.count } : current
          )
        }
      />

      {similar.length > 0 && (
        <section className="rec-section">
          <div className="section-head">
            <div>
              <p className="eyebrow">Content-based picks</p>
              <h2>Similar products.</h2>
            </div>
            <Link to="/compare">Compare selected →</Link>
          </div>
          <div className="product-grid">
            {similar.slice(0, 3).map((item) => (
              <article className="product-tile" key={item.id}>
                <Link to={`/products/${item.id}`} className={`product-image ${getTone(item)}`}>
                  <span>{item.category}</span>
                  <div>{item.name.split(" ").slice(0, 2).join(" ")}</div>
                </Link>
                <div className="product-meta">
                  <div>
                    <Link to={`/products/${item.id}`}><h3>{item.name}</h3></Link>
                    <p className="rec-reason">{item.reason}</p>
                  </div>
                  <div className="product-price">
                    <strong>₹{item.price.toLocaleString("en-IN")}</strong>
                    <button onClick={() => add(item)} disabled={item.stock < 1}>
                      {item.stock < 1 ? "Sold out" : "Add"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
