import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../../context/CartContext.jsx";
import { useCompare } from "../../context/CompareContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { useWishlist } from "../../context/WishlistContext.jsx";
import useDialogFocus from "../../hooks/useDialogFocus.js";
import usePresence from "../../hooks/usePresence.js";
import { flyToCart } from "../../utils/motion.js";
import { getProductGallery, getProductTone, isWaitingForImages } from "../../utils/productMedia.js";
import { firstOption } from "../../utils/variants.js";
import OptionPicker from "./OptionPicker.jsx";
import ImagePlaceholder from "./ImagePlaceholder.jsx";
import { IconArrowRight, IconClose, IconCompare, IconHeart, IconStar } from "../common/Icons.jsx";
import { rupees } from "../../utils/money.js";

export default function QuickViewModal({ product: requested, onClose }) {
  const { mounted, layer } = usePresence(Boolean(requested), 180);
  const lastProduct = useRef(requested);
  if (requested) lastProduct.current = requested;
  const product = lastProduct.current;
  const { add } = useCart();
  const { toggle: toggleWishlist, has: isSaved } = useWishlist();
  const { toggle: toggleCompare, has: isComparing } = useCompare();
  const toast = useToast();
  const [qty, setQty] = useState(1);
  const [optionId, setOptionId] = useState(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const dialogRef = useDialogFocus(Boolean(requested), onClose);

  useEffect(() => {
    setQty(1);
    setOptionId(null);
    setActiveIdx(0);
  }, [product]);

  if (!mounted || !product) return null;

  const gallery = getProductGallery(product);
  const activeImg = gallery[activeIdx] || gallery[0] || null;
  const option = product.variants?.find((v) => v._id === optionId) || firstOption(product);
  const { price, stock } = option || product;
  const maxStock = Number.isFinite(stock) ? stock : 10;
  const outOfStock = maxStock < 1;

  function handleAdd() {
    if (outOfStock) return;
    for (let i = 0; i < qty; i += 1) {
      add(product, option);
    }
    flyToCart(dialogRef.current?.querySelector(".quickview-photo"));
    toast.success(`Added ${qty} × ${product.name}${option ? ` (${option.name})` : ""} to cart`);
    onClose();
  }

  return (
    <div className="modal-backdrop" {...layer} role="presentation" onClick={onClose}>
      <div
        ref={dialogRef}
        className="quickview-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quickview-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Close quick view"
        >
          <IconClose size={20} />
        </button>

        <div className="quickview-grid">
          <div className="quickview-media">
            {activeImg ? (
              <img src={activeImg.url} alt={activeImg.alt || product.name} className="quickview-photo" key={activeImg.url} />
            ) : isWaitingForImages(product) ? (
              <div className="product-image has-photo"><ImagePlaceholder name={product.name} /></div>
            ) : (
              <div className={`product-image ${getProductTone(product)}`}>
                <span>{product.category}</span>
                <div>{product.name}</div>
              </div>
            )}
            {gallery.length > 1 && (
              <div className="quickview-thumbs" role="group" aria-label="Product thumbnails">
                {gallery.map((img, idx) => (
                  <button
                    key={img._id || img.url}
                    type="button"
                    className={`qv-thumb ${idx === activeIdx ? "active" : ""}`}
                    onClick={() => setActiveIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                  >
                    <img src={img.url} alt={img.alt || product.name} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="quickview-copy">
            <h2 id="quickview-title">{product.name}</h2>

            <div className="qv-meta-row">
              <strong className="qv-price">{rupees(Number(price))}</strong>
              {product.ratingCount > 0 && (
                <span className="rating-pill">
                  <IconStar size={14} filled />
                  {Number(product.ratingAverage).toFixed(1)} ({product.ratingCount})
                </span>
              )}
            </div>

            <p className="qv-desc">
              {product.description || "A thoughtfully crafted everyday essential from the Shopwise+ collection."}
            </p>

            <p className={`stock-pill ${outOfStock ? "out" : maxStock <= 5 ? "low" : "in"}`}>
              {outOfStock ? "Out of stock" : maxStock <= 5 ? `Only ${maxStock} left` : `${maxStock} in stock`}
            </p>

            {product.features?.length > 0 && (
              <ul className="feature-list compact">
                {product.features.slice(0, 3).map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}

            {option && <OptionPicker product={product} value={option} onChange={(next) => { setOptionId(next._id); setQty(1); }} />}

            <div className="qv-purchase-row">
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
              <button type="button" className="button flex-1" onClick={handleAdd} disabled={outOfStock}>
                {outOfStock ? "Sold out" : "Add to cart"}
              </button>
            </div>

            <div className="qv-secondary-actions">
              <button
                type="button"
                className={`ghost-chip-btn ${isSaved(product.id) ? "active" : ""}`}
                onClick={() => {
                  const saved = isSaved(product.id);
                  toggleWishlist(product);
                  toast.info(saved ? `Removed ${product.name} from wishlist` : `Saved ${product.name} to wishlist`);
                }}
              >
                <IconHeart size={15} filled={isSaved(product.id)} />
                {isSaved(product.id) ? "Saved" : "Wishlist"}
              </button>
              <button
                type="button"
                className={`ghost-chip-btn ${isComparing(product.id) ? "active" : ""}`}
                onClick={() => toggleCompare(product)}
              >
                <IconCompare size={15} />
                {isComparing(product.id) ? "Comparing" : "Compare"}
              </button>
            </div>

            <Link to={`/products/${product.id}`} className="qv-full-link" onClick={onClose}>
              View full product details <IconArrowRight size={15} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
