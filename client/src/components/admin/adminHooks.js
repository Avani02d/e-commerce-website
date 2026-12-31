import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { adminApi } from "../../services/adminApi.js";

export const AdminContext = createContext({ confirm: async () => false, refreshTodo: () => {}, todo: {} });
/** { confirm(options) => Promise<boolean>, refreshTodo(), todo } */
export const useAdminArea = () => useContext(AdminContext);

export function useAdminApi() {
  const { session } = useAuth();
  return useMemo(() => adminApi(session?.token), [session?.token]);
}

/**
 * Loads data and keeps the last good answer on screen while the next one is on its way.
 * Only the newest request may set the result, so fast typing never shows stale rows.
 */
export function useAdminData(path, params) {
  const api = useAdminApi();
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const latest = useRef(0);
  const key = JSON.stringify(params || {});

  const load = useCallback(async () => {
    const id = ++latest.current;
    setState((current) => ({ ...current, error: "", loading: true }));
    try {
      const data = await api.get(path, JSON.parse(key));
      if (id === latest.current) setState({ data, error: "", loading: false });
    } catch (error) {
      if (id === latest.current) setState((current) => ({ ...current, error: error.message, loading: false }));
    }
  }, [api, path, key]);

  useEffect(() => {
    load();
    return () => { latest.current += 1; };
  }, [load]);

  const setData = useCallback((next) => setState((current) => ({ ...current, data: typeof next === "function" ? next(current.data) : next })), []);
  return { ...state, reload: load, setData };
}

/** Filters live in the address, so a filtered list can be bookmarked, shared and returned to. */
export function useFilters(defaults) {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(Object.entries({ page: "1", ...defaults }).map(([key, fallback]) => [key, params.get(key) ?? fallback]));
  const set = useCallback((patch) => {
    setParams(() => {
      // The router passes the address of the last drawing, which misses a change made since then.
      const next = new URLSearchParams(window.location.search);
      // Any new filter starts again at the first page.
      if (!("page" in patch)) next.delete("page");
      for (const [key, value] of Object.entries(patch)) {
        if (value === "" || value === null || String(value) === String({ page: "1", ...defaults }[key])) next.delete(key);
        else next.set(key, String(value));
      }
      return next;
    }, { replace: true, preventScrollReset: true });
  }, [setParams]);
  const active = Object.entries(defaults).some(([key, fallback]) => key !== "sort" && values[key] !== fallback);
  const clear = () => set(Object.fromEntries(Object.keys(defaults).filter((key) => key !== "sort").map((key) => [key, defaults[key]])));
  return { values, set, active, clear };
}

/** Ticked rows. Rows that are no longer listed are dropped, so a bulk action only ever touches what is visible. */
export function useSelection(ids) {
  const [picked, setPicked] = useState(() => new Set());
  const visible = ids.filter((id) => picked.has(id));
  return {
    ids: visible,
    has: (id) => picked.has(id),
    all: ids.length > 0 && visible.length === ids.length,
    some: visible.length > 0 && visible.length < ids.length,
    toggle: (id) => setPicked((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    }),
    toggleAll: () => setPicked(visible.length === ids.length ? new Set() : new Set(ids)),
    clear: () => setPicked(new Set())
  };
}

export function useTitle(title) {
  useEffect(() => {
    const before = document.title;
    document.title = `${title} · Shopwise+ admin`;
    return () => { document.title = before; };
  }, [title]);
}
