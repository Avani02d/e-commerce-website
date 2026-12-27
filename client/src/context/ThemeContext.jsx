import { createContext, useContext, useLayoutEffect, useState } from "react";
import { withViewTransition } from "../utils/motion.js";

const ThemeContext = createContext(null);

function getInitialDark() {
  try {
    const stored = localStorage.getItem("shopwise-theme");
    if (stored === "dark") return true;
    if (stored === "light") return false;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  } catch {
    return false;
  }
}

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(getInitialDark);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try {
      localStorage.setItem("shopwise-theme", dark ? "dark" : "light");
    } catch {
      // Ignore storage errors cleanly.
    }
  }, [dark]);

  /** The new theme opens as a circle from the button that was pressed. */
  function toggle(event) {
    const box = event?.currentTarget?.getBoundingClientRect?.();
    const root = document.documentElement;
    root.style.setProperty("--reveal-x", `${box ? box.left + box.width / 2 : window.innerWidth}px`);
    root.style.setProperty("--reveal-y", `${box ? box.top + box.height / 2 : 0}px`);
    withViewTransition("theme", () => setDark((value) => !value));
  }

  return (
    <ThemeContext.Provider value={{ dark, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
