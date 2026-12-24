import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { cartApi } from "../services/api";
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
          .map((item) => ({
            id: item.product._id,
            name: item.product.name,
            category: item.product.category,
            price: item.product.price,
            stock: item.product.stock,
            quantity: item.quantity
          }));
        if (next.length) {
          setItems(persistCart(next));
        }
      })
      .catch(() => {});
  }, [session?.token]);

  function add(product) {
    setCartError("");
    let previous = [];
    let blocked = false;
    setItems((current) => {
      previous = current;
      const existing = current.find((item) => item.id === product.id);
      if (Number.isFinite(product.stock) && (existing?.quantity || 0) + 1 > product.stock) {
        blocked = true;
        setCartError(`Only ${product.stock} unit(s) of ${product.name} available.`);
        return current;
      }
      const next = existing
        ? current.map((item) => (item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item))
        : [...current, { ...product, quantity: 1 }];
      return persistCart(next);
    });
    if (!blocked && session?.token) {
      cartApi.add(session.token, String(product.id)).catch((error) => {
        if (error?.status === 409 || error?.status === 400) {
          setItems(persistCart(previous));
          setCartError(error.message);
        }
      });
    }
  }

  function updateQuantity(productId, quantity) {
    setCartError("");
    if (quantity < 1) return remove(productId);
    let previous = [];
    let blocked = false;
    setItems((current) => {
      previous = current;
      const target = current.find((item) => item.id === productId);
      if (target && Number.isFinite(target.stock) && quantity > target.stock) {
        blocked = true;
        setCartError(`Only ${target.stock} unit(s) of ${target.name} available.`);
        return current;
      }
      return persistCart(current.map((item) => (item.id === productId ? { ...item, quantity } : item)));
    });
    if (!blocked && session?.token) {
      cartApi.update(session.token, String(productId), quantity).catch((error) => {
        if (error?.status === 409 || error?.status === 400) {
          setItems(persistCart(previous));
          setCartError(error.message);
        }
      });
    }
  }

  function remove(productId) {
    setCartError("");
    setItems((current) => persistCart(current.filter((item) => item.id !== productId)));
    if (session?.token) cartApi.remove(session.token, String(productId)).catch(() => {});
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
