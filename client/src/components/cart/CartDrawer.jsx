import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../../context/CartContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { getPrimaryImage, getProductTone } from "../../utils/productMedia.js";
import { IconArrowRight, IconBag, IconClose, IconTrash } from "../common/Icons.jsx";

export default function CartDrawer({ open, onClose }) {
  const { items, count, cartError, updateQuantity, remove } = useCart();
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="drawer-backdrop" role="presentation" onClick={onClose}>
      <aside
        className="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart drawer"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-head">
          <div className="drawer-title">
            <IconBag size={18} />
            <h2>Your Cart ({count})</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close cart drawer">
            <IconClose size={20} />
          </button>
        </div>

        {cartError && <p className="form-error drawer-error">{cartError}</p>}

        {!items.length ? (
          <div className="drawer-empty">
            <div className="empty-icon-circle"><IconBag size={28} /></div>
            <h3>Your cart is empty</h3>
            <p>Explore thoughtfully curated essentials and add something you love.</p>
            <Link className="button" to="/products" onClick={onClose}>
              Explore Products <IconArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <>
            <div className="drawer-items">
              {items.map((item) => {
                const img = getPrimaryImage(item);
                return (
                  <div className="drawer-item" key={item.id}>
                    <Link to={`/products/${item.id}`} className="drawer-thumb" onClick={onClose}>
                      {img ? (
                        <img src={img.url} alt={img.alt || item.name} />
                      ) : (
                        <div className={`thumb-fallback ${getProductTone(item)}`} />
                      )}
                    </Link>
                    <div className="drawer-item-body">
                      <Link to={`/products/${item.id}`} className="drawer-item-name" onClick={onClose}>
                        {item.name}
                      </Link>
                      <span className="drawer-item-price">₹{item.price.toLocaleString("en-IN")}</span>
                      <div className="drawer-item-controls">
                        <div className="qty-stepper compact">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            aria-label={`Decrease quantity for ${item.name}`}
                          >
                            −
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            aria-label={`Increase quantity for ${item.name}`}
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          className="drawer-remove"
                          onClick={() => {
                            remove(item.id);
                            toast.info(`Removed ${item.name}`);
                          }}
                          aria-label={`Remove ${item.name}`}
                        >
                          <IconTrash size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="drawer-foot">
              <div className="drawer-subtotal">
                <span>Subtotal</span>
                <strong>₹{subtotal.toLocaleString("en-IN")}</strong>
              </div>
              <p className="drawer-note">Final totals & coupons are verified securely on the server at checkout.</p>
              <div className="drawer-actions">
                <Link className="button w-full" to="/checkout" onClick={onClose}>
                  Proceed to Checkout <IconArrowRight size={16} />
                </Link>
                <Link className="button-secondary w-full" to="/cart" onClick={onClose}>
                  View Full Cart
                </Link>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
