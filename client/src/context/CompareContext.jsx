import { createContext, useContext, useMemo, useState } from "react";

const CompareContext = createContext(null);
const MAX_COMPARE = 4;

function readStoredCompare() {
  try {
    const raw = localStorage.getItem("shopwise-compare");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_COMPARE) : [];
  } catch {
    localStorage.removeItem("shopwise-compare");
    return [];
  }
}

/** Only what the tray shows. */
function summary({ id, name, category, price, catalogKey, image, images }) {
  return { id, name, category, price, catalogKey, image, images: images?.slice(0, 1) };
}

export function CompareProvider({ children }) {
  const [items, setItems] = useState(readStoredCompare);
  const [notice, setNotice] = useState("");

  function persist(next) {
    localStorage.setItem("shopwise-compare", JSON.stringify(next));
    return next;
  }

  function toggle(product) {
    setNotice("");
    setItems((current) => {
      const exists = current.some((item) => item.id === product.id);
      if (exists) {
        return persist(current.filter((item) => item.id !== product.id));
      }
      if (current.length >= MAX_COMPARE) {
        setNotice(`You can compare up to ${MAX_COMPARE} products at once.`);
        return current;
      }
      return persist([...current, summary(product)]);
    });
  }

  /** Compares exactly these products, for example from a shared link or a search. */
  function replace(products) {
    setNotice("");
    setItems(persist(products.slice(0, MAX_COMPARE).map(summary)));
  }

  function remove(id) {
    setNotice("");
    setItems((current) => persist(current.filter((item) => item.id !== id)));
  }

  function clear() {
    setNotice("");
    setItems(persist([]));
  }

  const value = useMemo(
    () => ({
      items,
      notice,
      toggle,
      replace,
      remove,
      clear,
      has: (id) => items.some((item) => item.id === id),
      maxCompare: MAX_COMPARE
    }),
    [items, notice]
  );

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export function useCompare() {
  return useContext(CompareContext);
}
