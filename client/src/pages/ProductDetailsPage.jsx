import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import ErrorBoundary from "../components/common/ErrorBoundary.jsx";
import useDialogFocus from "../hooks/useDialogFocus.js";
import usePresence from "../hooks/usePresence.js";
import { flyToCart, flyToTray, openProduct } from "../utils/motion.js";
import SceneFallback from "../components/three/SceneFallback.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { useCompare } from "../context/CompareContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useWishlist } from "../context/WishlistContext.jsx";
import ReviewSection from "../components/product/ReviewSection.jsx";
import { productsApi, recommendationsApi } from "../services/api";
import { getPrimaryImage, getProductGallery, getProductTone, modelKeyOf, isWaitingForImages, responsiveImage } from "../utils/productMedia.js";

const ProductModelViewer = lazy(() => import("../components/three/ProductModelViewer.jsx"));
import OptionPicker from "../components/product/OptionPicker.jsx";
import { firstOption, hasOptions, priceLabel } from "../utils/variants.js";
import ImagePlaceholder from "../components/product/ImagePlaceholder.jsx";
import {
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconCompare,
  IconHeart,
  IconStar
} from "../components/common/Icons.jsx";
import { rupees } from "../utils/money.js";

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

/** One view per product and visit. */
function countView(productId) {
  try {
    const key = `shopwise-viewed-${productId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    // Without storage every visit to the page counts.
  }
  productsApi.countView(productId).catch(() => {});
}

export default function ProductDetailsPage() {
  const { id } = useParams();
  const { session } = useAuth();
  const { add } = useCart();
  const { toggle, has } = useWishlist();
  const { toggle: toggleCompare, replace: compareThese, has: isComparing } = useCompare();
  const toast = useToast();
  const navigate = useNavigate();
  // A product card hands over what it already shows, so the page is there at once and then refreshes.
  const { state: linkState, search } = useLocation();
  const handed = linkState?.product;
  const seed = handed && String(handed.id) === String(id) ? handed : null;
  const [loaded, setLoaded] = useState({ id: null, item: null });
  const product = loaded.id === id ? loaded.item : seed;
  const setProduct = (next) =>
    setLoaded((current) => ({ id, item: typeof next === "function" ? next(current.id === id ? current.item : seed) : next }));
  const [similar, setSimilar] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const requestedView = new URLSearchParams(search).get("view") === "3d" ? "3d" : "photos";
  const [viewMode, setViewMode] = useState(requestedView);
  const [qty, setQty] = useState(1);
  const [optionId, setOptionId] = useState(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartX = useRef(null);
  const photoRef = useRef(null);
  const [turn, setTurn] = useState({ from: "", dir: "" });
  const lightbox = usePresence(lightboxOpen, 160);
  const lightboxRef = useDialogFocus(lightboxOpen, () => setLightboxOpen(false));

  useEffect(() => {
    setActiveImageIdx(0);
    setViewMode(requestedView);
    setQty(1);
    setOptionId(null);
    setLightboxOpen(false);
    setSimilar([]);
    setTurn({ from: "", dir: "" });
    let active = true;
    setLoading(true);
    setError("");
    productsApi
      .get(id)
      .then((item) => {
        if (!active) return;
        setProduct(item);
        saveLocalRecentView(String(item.id));
        if (item._id) countView(String(item._id));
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

  const galleryImages = getProductGallery(product);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e) => {
      if (e.key === "ArrowRight" && galleryImages.length > 1) {
        setActiveImageIdx((i) => (i + 1) % galleryImages.length);
      }
      if (e.key === "ArrowLeft" && galleryImages.length > 1) {
        setActiveImageIdx((i) => (i - 1 + galleryImages.length) % galleryImages.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen, galleryImages.length]);

  if (loading && !product) {
    return (
      <main className="page is-loading-product" aria-busy="true" aria-label="Loading product">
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
        <Link className="button" to="/products">
          Back to products <IconArrowRight size={16} />
        </Link>
      </main>
    );
  }

  const option = product.variants?.find((v) => v._id === optionId) || firstOption(product);
  const { price, stock } = option || product;
  const maxStock = Number.isFinite(stock) ? stock : 10;
  const outOfStock = maxStock < 1;
  // Typed values first, then free-text ones that say something new.
  const typedRows = (product.specRows || []).map((row) => [row.label, row.text]);
  const saidAlready = ([label, value]) => typedRows.some(([l, t]) => l.toLowerCase() === label.toLowerCase() || t.toLowerCase().includes(String(value).toLowerCase()));
  const freeRows = product.specs && typeof product.specs === "object" ? Object.entries(product.specs).filter((row) => !saidAlready(row)) : [];
  const specsEntries = [...typedRows, ...freeRows];
  const siblings = similar.filter((p) => p.family && p.family === product.family).slice(0, 3);
  const currentImg = galleryImages[activeImageIdx] || galleryImages[0] || null;

  /** The next photo wipes in over the current one, from the side the visitor is heading to. */
  function showImage(index, dir) {
    if (index === activeImageIdx) return;
    setTurn({ from: currentImg?.url || "", dir });
    setActiveImageIdx(index);
  }
  const goPrev = () => showImage((activeImageIdx - 1 + galleryImages.length) % galleryImages.length, "prev");
  const goNext = () => showImage((activeImageIdx + 1) % galleryImages.length, "next");

  /** Hovering magnifies the part of the photo under the cursor. */
  function onZoomMove(e) {
    if (e.pointerType !== "mouse" || !photoRef.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    photoRef.current.style.transformOrigin = `${((e.clientX - box.left) / box.width) * 100}% ${((e.clientY - box.top) / box.height) * 100}%`;
  }
  function onTouchStart(e) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }
  function onTouchEnd(e) {
    if (touchStartX.current === null || galleryImages.length < 2) return;
    const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    if (dx < -45) goNext();
    if (dx > 45) goPrev();
    touchStartX.current = null;
  }

  function handleAddToCart() {
    if (outOfStock) return;
    for (let i = 0; i < qty; i += 1) {
      add(product, option);
    }
    flyToCart(photoRef.current);
    toast.success(`Added ${qty} × ${product.name}${option ? ` (${option.name})` : ""} to cart`);
  }

  return (
    <main className="page detail-page-wrap">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to="/products">Products</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/products?category=${encodeURIComponent(product.category)}`}>{product.category}</Link>
        <span aria-hidden="true">/</span>
        <span>{product.name}</span>
      </nav>

      <section className="detail-grid">
        <div className="detail-gallery">
          {modelKeyOf(product) && (
            <div className="viewer-mode-tabs" role="tablist" aria-label="Product media view">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "photos"}
                className={viewMode === "photos" ? "active" : ""}
                onClick={() => setViewMode("photos")}
              >
                Images
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "3d"}
                className={viewMode === "3d" ? "active" : ""}
                onClick={() => setViewMode("3d")}
              >
                3D view
              </button>
            </div>
          )}

          {viewMode === "3d" && modelKeyOf(product) ? (
            <ErrorBoundary>
              <Suspense
                fallback={
                  <SceneFallback
                    src={currentImg?.url}
                    alt={`${product.name} product image`}
                    note="Loading interactive 3D model…"
                  />
                }
              >
                <ProductModelViewer
                  key={product.id}
                  modelKey={modelKeyOf(product)}
                  fallbackSrc={currentImg?.url}
                  productName={product.name}
                  features={product.features}
                />
              </Suspense>
            </ErrorBoundary>
          ) : currentImg ? (
            <div
              className="detail-image has-photo"
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
            >
              <button
                type="button"
                className="detail-zoom-trigger"
                style={turn.from ? { backgroundImage: `url("${turn.from}")` } : undefined}
                onPointerMove={onZoomMove}
                onClick={() => setLightboxOpen(true)}
                aria-label="Open fullscreen image preview"
              >
                <img ref={photoRef} key={currentImg.url} data-turn={turn.dir} {...responsiveImage(currentImg, "(min-width: 1000px) 640px, 92vw")} alt={currentImg.alt || product.name} width="800" height="800" loading="eager" fetchPriority="high" />
              </button>
              {galleryImages.length > 1 && (
                <>
                  <button type="button" className="gallery-arrow prev" onClick={goPrev} aria-label="Previous image">
                    <IconChevronLeft size={18} />
                  </button>
                  <button type="button" className="gallery-arrow next" onClick={goNext} aria-label="Next image">
                    <IconChevronRight size={18} />
                  </button>
                  <span className="gallery-counter" aria-live="polite">
                    {activeImageIdx + 1} / {galleryImages.length}
                  </span>
                </>
              )}
            </div>
          ) : isWaitingForImages(product) ? (
            <div className="detail-image has-photo"><ImagePlaceholder name={product.name} /></div>
          ) : (
            <div className={`detail-image ${getProductTone(product)}`}>
              <span>{product.category}</span>
              <strong>{product.name}</strong>
            </div>
          )}

          {viewMode === "photos" && galleryImages.length > 1 && (
            <div className="gallery-thumbs" role="group" aria-label="Product image gallery">
              {galleryImages.map((img, idx) => (
                <button
                  type="button"
                  key={img._id || img.url}
                  className={`gallery-thumb ${idx === activeImageIdx ? "active" : ""}`}
                  onClick={() => showImage(idx, idx > activeImageIdx ? "next" : "prev")}
                  aria-label={`View image ${idx + 1} of ${galleryImages.length}`}
                  aria-pressed={idx === activeImageIdx}
                >
                  <img {...responsiveImage(img, "96px")} alt={img.alt || `${product.name} ${idx + 1}`} loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="detail-copy">
          <h1>{product.name}</h1>

          <div className="detail-meta-bar">
            <strong className="detail-price">{rupees(price)}</strong>
            {product.ratingCount > 0 && (
              <span className="rating-pill">
                <IconStar size={14} filled />
                {Number(product.ratingAverage).toFixed(1)} · {product.ratingCount} review(s)
              </span>
            )}
          </div>

          <p className={`stock-pill ${outOfStock ? "out" : maxStock <= 5 ? "low" : "in"}`}>
            {outOfStock ? "Currently out of stock" : `${stock} available`}
          </p>

          <p className="detail-description">
            {product.description || "A considered everyday essential, selected for quality, comfort, and everyday durability."}
          </p>

          {product.features?.length > 0 && (
            <ul className="feature-list">
              {product.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}

          {option && <OptionPicker product={product} value={option} onChange={(next) => { setOptionId(next._id); setQty(1); }} />}

          <div className="detail-purchase-box">
            <div className="qty-stepper" aria-label="Select quantity">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                disabled={outOfStock || qty <= 1}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <span>{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(maxStock, q + 1))}
                disabled={outOfStock || qty >= maxStock}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
            <button type="button" className="button flex-1" onClick={handleAddToCart} disabled={outOfStock}>
              {outOfStock ? "Sold out" : "Add to cart"}
            </button>
          </div>

          <div className="detail-actions">
            <button
              type="button"
              className={`ghost-chip-btn ${has(product.id) ? "active" : ""}`}
              onClick={() => {
                const saved = has(product.id);
                toggle(product);
                toast.info(saved ? `Removed ${product.name} from wishlist` : `Saved ${product.name} to wishlist`);
              }}
            >
              <IconHeart size={16} filled={has(product.id)} />
              {has(product.id) ? "Saved" : "Save to wishlist"}
            </button>
            <button
              type="button"
              className={`ghost-chip-btn ${isComparing(product.id) ? "active" : ""}`}
              onClick={() => {
                toggleCompare(product);
                if (!isComparing(product.id)) flyToTray(photoRef.current, product.id);
              }}
            >
              <IconCompare size={16} />
              {isComparing(product.id) ? "Comparing" : "+ Compare"}
            </button>
          </div>

          {specsEntries.length > 0 && (
            <div className="detail-specs-card">
              <h2>Specifications</h2>
              {product.demoSpecs && <p className="demo-note">This product is fictional. Its specifications are made up for this demo shop.</p>}
              <dl className="spec-list">
                {specsEntries.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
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
            <h2>Similar products</h2>
            {siblings.length > 0 && product.familyName ? (
              <Link to="/compare" onClick={() => compareThese([product, ...siblings])}>Compare these {product.familyName.toLowerCase()}</Link>
            ) : <Link to="/compare">Compare selected</Link>}
          </div>
          <div className="product-grid">
            {similar.slice(0, 3).map((item) => {
              const img = getPrimaryImage(item);
              return (
                <article className="product-tile" key={item.id}>
                  <div className="product-media">
                    <Link
                      to={`/products/${item.id}`}
                      onClick={(e) => openProduct(e, { navigate, product: item, path: `/products/${item.id}`, photo: e.currentTarget.querySelector("img") })}
                      className={`product-image ${img || isWaitingForImages(item) ? "has-photo" : getProductTone(item)}`}>
                      {img ? (
                        <img {...responsiveImage(img, "(min-width: 1100px) 410px, 46vw")} alt={img.alt || item.name} className="product-photo primary" loading="lazy" />
                      ) : isWaitingForImages(item) ? (
                        <ImagePlaceholder name={item.name} />
                      ) : (
                        <>
                          <span>{item.category}</span>
                          <div>{item.name.split(" ").slice(0, 2).join(" ")}</div>
                        </>
                      )}
                    </Link>
                  </div>
                  <div className="product-meta">
                    <div>
                      <Link to={`/products/${item.id}`}><h3>{item.name}</h3></Link>
                      <p className="rec-reason">{item.reason}</p>
                    </div>
                    <div className="product-price">
                      <strong>{priceLabel(item)}</strong>
                      {hasOptions(item) ? <Link to={`/products/${item.id}`}>Options</Link> : <button
                        type="button"
                        onClick={() => {
                          add(item);
                          toast.success(`Added ${item.name} to cart`);
                        }}
                        disabled={item.stock < 1}
                      >
                        {item.stock < 1 ? "Sold out" : "Add"}
                      </button>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Sticky mobile purchase bar */}
      <div className="mobile-buy-bar" aria-label="Quick purchase bar">
        <div>
          <small>{product.name}{option ? ` (${option.name})` : ""}</small>
          <strong>{rupees(price)}</strong>
        </div>
        <button type="button" className="button" onClick={handleAddToCart} disabled={outOfStock}>
          {outOfStock ? "Sold out" : "Add to cart"}
        </button>
      </div>

      {/* Fullscreen lightbox modal */}
      {lightbox.mounted && currentImg && (
        <div ref={lightboxRef} className="lightbox-backdrop" {...lightbox.layer} role="dialog" aria-modal="true" aria-label="Fullscreen product gallery" onClick={() => setLightboxOpen(false)}>
          <button type="button" className="lightbox-close" onClick={() => setLightboxOpen(false)} aria-label="Close fullscreen preview">
            <IconClose size={22} />
          </button>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <img src={currentImg.url} alt={currentImg.alt || product.name} />
            {galleryImages.length > 1 && (
              <>
                <button type="button" className="lightbox-arrow prev" onClick={goPrev} aria-label="Previous image">
                  <IconChevronLeft size={22} />
                </button>
                <button type="button" className="lightbox-arrow next" onClick={goNext} aria-label="Next image">
                  <IconChevronRight size={22} />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
