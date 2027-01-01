import { Link } from "react-router-dom";
import { useCart } from "../../context/CartContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import useDialogFocus from "../../hooks/useDialogFocus.js";
import useGridFlip from "../../hooks/useGridFlip.js";
import usePresence from "../../hooks/usePresence.js";
import { useMotion } from "../../context/MotionContext.jsx";
import { getPrimaryImage, getProductTone } from "../../utils/productMedia.js";
import { lineName } from "../../utils/variants.js";
import RollingNumber from "../common/RollingNumber.jsx";
import { IconArrowRight, IconBag, IconClose, IconTrash } from "../common/Icons.jsx";
import { rupees } from "../../utils/money.js";

export default function CartDrawer({ open, onClose }) {
  const { items, count, cartError, updateQuantity, remove } = useCart();
  const toast = useToast();

  const dialogRef = useDialogFocus(open, onClose);

  const { mounted, layer } = usePresence(open, 200);
  const { reduced } = useMotion();
  const listRef = useGridFlip(reduced);

  if (!mounted) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="drawer-backdrop" {...layer} role="presentation" onClick={onClose}>
      <aside
        ref={dialogRef}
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
            <p>Anything you add will wait for you here.</p>
            <Link className="button" to="/products" onClick={onClose}>
              Explore Products <IconArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <>
            <div className="drawer-items" ref={listRef}>
              {items.map((item) => {
                const img = getPrimaryImage(item);
                return (
                  <div className="drawer-item" key={item.id} data-flip-id={item.id}>
                    <Link to={`/products/${item.productId || item.id}`} className="drawer-thumb" onClick={onClose}>
                      {img ? (
                        <img src={img.url} alt={img.alt || item.name} />
                      ) : (
                        <div className={`thumb-fallback ${getProductTone(item)}`} />
                      )}
                    </Link>
                    <div className="drawer-item-body">
                      <Link to={`/products/${item.productId || item.id}`} className="drawer-item-name" onClick={onClose}>
                        {lineName(item)}
                      </Link>
                      <span className="drawer-item-price">{rupees(item.price)}</span>
                      <div className="drawer-item-controls">
                        <div className="qty-stepper compact">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            aria-label={`Decrease quantity for ${lineName(item)}`}
                          >
                            −
                          </button>
                          <span><RollingNumber value={item.quantity} /></span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            aria-label={`Increase quantity for ${lineName(item)}`}
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          className="drawer-remove"
                          onClick={() => {
                            remove(item.id);
                            toast.info(`Removed ${lineName(item)}`);
                          }}
                          aria-label={`Remove ${lineName(item)}`}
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
                <strong><RollingNumber value={subtotal} money /></strong>
              </div>
              <p className="drawer-note">Add a coupon at checkout. We confirm the final total there.</p>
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
