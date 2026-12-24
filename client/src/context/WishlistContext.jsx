import { createContext, useContext, useMemo, useState } from "react";

const WishlistContext = createContext(null);

function readStoredWishlist() {
  try {
    const raw = localStorage.getItem("shopwise-wishlist");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    localStorage.removeItem("shopwise-wishlist");
    return [];
  }
}

export function WishlistProvider({ children }) {
  const [items, setItems] = useState(readStoredWishlist);

  function toggle(product) {
    setItems((current) => {
      const exists = current.some((item) => item.id === product.id);
      const next = exists ? current.filter((item) => item.id !== product.id) : [...current, product];
      localStorage.setItem("shopwise-wishlist", JSON.stringify(next));
      return next;
    });
  }

  const value = useMemo(
    () => ({ items, toggle, has: (id) => items.some((item) => item.id === id) }),
    [items]
  );
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  return useContext(WishlistContext);
}
