import { createContext, useContext, useEffect, useLayoutEffect, useState } from "react";

const MotionContext = createContext({
  reduced: false,
  preference: "system",
  setPreference: () => {},
  toggle: () => {}
});

function readSystemReduced() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function MotionProvider({ children }) {
  const [preference, setPreferenceState] = useState(() => {
    try {
      const saved = localStorage.getItem("shopwise-motion");
      return saved === "reduced" || saved === "full" ? saved : "system";
    } catch {
      return "system";
    }
  });
  const [systemReduced, setSystemReduced] = useState(readSystemReduced);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e) => setSystemReduced(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const reduced = preference === "reduced" || (preference === "system" && systemReduced);

  useLayoutEffect(() => {
    document.documentElement.dataset.motion = reduced ? "reduced" : "full";
  }, [reduced]);

  function setPreference(next) {
    setPreferenceState(next);
    try {
      if (next === "system") localStorage.removeItem("shopwise-motion");
      else localStorage.setItem("shopwise-motion", next);
    } catch {
      // Ignore storage errors cleanly.
    }
  }

  function toggle() {
    setPreference(reduced ? "full" : "reduced");
  }

  return (
    <MotionContext.Provider value={{ reduced, preference, setPreference, toggle }}>
      {children}
    </MotionContext.Provider>
  );
}

export function useMotion() {
  return useContext(MotionContext);
}
