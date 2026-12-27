import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(1);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setToasts((current) => current.filter((t) => t.id !== id)), 180);
  }, []);

  const show = useCallback((message, { type = "info", duration = 3200 } = {}) => {
    const id = idRef.current++;
    setToasts((current) => [...current.slice(-3), { id, message, type }]);
    if (duration > 0) {
      setTimeout(() => dismiss(id), duration);
    }
    return id;
  }, [dismiss]);

  const value = useMemo(
    () => ({
      show,
      dismiss,
      success: (msg, opts) => show(msg, { ...opts, type: "success" }),
      error: (msg, opts) => show(msg, { ...opts, type: "error", duration: 4200 }),
      warning: (msg, opts) => show(msg, { ...opts, type: "warning" }),
      info: (msg, opts) => show(msg, { ...opts, type: "info" })
    }),
    [show, dismiss]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" role="region" aria-label="Notifications" aria-live="polite">
        {toasts.map((toast) => (
          <div className={`toast toast-${toast.type}`} data-state={toast.leaving ? "closing" : "open"} key={toast.id} role="status">
            <span className="toast-dot" aria-hidden="true" />
            <span className="toast-text">{toast.message}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext) || { show: () => {}, dismiss: () => {}, success: () => {}, error: () => {}, warning: () => {}, info: () => {} };
}
