import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { cartApi } from "../services/api";
import { cartLine, hasOptions } from "../utils/variants.js";
import { useAuth } from "./AuthContext.jsx";

const CartContext = createContext(null);

function readStoredCart() {
  try {
    const raw = localStorage.getItem("shopwise-cart");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    localStorage.removeItem("shopwise-cart");
    return [];
  }
}

function persistCart(next) {
  localStorage.setItem("shopwise-cart", JSON.stringify(next));
  return next;
}

export function CartProvider({ children }) {
  const { session } = useAuth();
  const [items, setItems] = useState(readStoredCart);
  const [cartError, setCartError] = useState("");

  useEffect(() => {
    if (!session?.token) return;
    cartApi
      .get(session.token)
      .then((cart) => {
        if (!cart.items?.length) return;
        const next = cart.items
          .filter((item) => item.product)
          .map((item) => {
            const variant = item.variant ? item.product.variants?.find((v) => v._id === item.variant) : null;
            // An option that was removed, or options added after this went into the cart: it can no longer be bought.
            if (Boolean(item.variant) !== Boolean(variant) || (hasOptions(item.product) && !variant)) return null;
            return cartLine(item.product, variant, item.quantity);
          })
          .filter(Boolean);
        if (next.length) {
          setItems(persistCart(next));
        }
      })
      .catch(() => {});
  }, [session?.token]);

  function add(product, variant = null) {
    setCartError("");
    const line = cartLine(product, variant);
    let previous = [];
    let blocked = false;
    setItems((current) => {
      previous = current;
      const existing = current.find((item) => item.id === line.id);
      if (Number.isFinite(line.stock) && (existing?.quantity || 0) + 1 > line.stock) {
        blocked = true;
        setCartError(`Only ${line.stock} unit(s) of ${line.name} available.`);
        return current;
      }
      const next = existing
        ? current.map((item) => (item.id === line.id ? { ...item, quantity: item.quantity + 1 } : item))
        : [...current, line];
      return persistCart(next);
    });
    if (!blocked && session?.token) {
      cartApi.add(session.token, line.productId, 1, line.variantId).catch((error) => {
        if (error?.status === 409 || error?.status === 400) {
          setItems(persistCart(previous));
          setCartError(error.message);
        }
      });
    }
  }

  function updateQuantity(lineId, quantity) {
    setCartError("");
    if (quantity < 1) return remove(lineId);
    const [productId, variantId] = String(lineId).split(":");
    let previous = [];
    let blocked = false;
    setItems((current) => {
      previous = current;
      const target = current.find((item) => item.id === lineId);
      if (target && Number.isFinite(target.stock) && quantity > target.stock) {
        blocked = true;
        setCartError(`Only ${target.stock} unit(s) of ${target.name} available.`);
        return current;
      }
      return persistCart(current.map((item) => (item.id === lineId ? { ...item, quantity } : item)));
    });
    if (!blocked && session?.token) {
      cartApi.update(session.token, productId, quantity, variantId).catch((error) => {
        if (error?.status === 409 || error?.status === 400) {
          setItems(persistCart(previous));
          setCartError(error.message);
        }
      });
    }
  }

  function remove(lineId) {
    setCartError("");
    const [productId, variantId] = String(lineId).split(":");
    setItems((current) => persistCart(current.filter((item) => item.id !== lineId)));
    if (session?.token) cartApi.remove(session.token, productId, variantId).catch(() => {});
  }

  function clear() {
    setCartError("");
    setItems(persistCart([]));
    if (session?.token) cartApi.clear(session.token).catch(() => {});
  }

  const value = useMemo(
    () => ({
      items,
      cartError,
      clearError: () => setCartError(""),
      add,
      updateQuantity,
      remove,
      clear,
      count: items.reduce((sum, item) => sum + item.quantity, 0)
    }),
    [items, cartError]
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  return useContext(CartContext);
}
