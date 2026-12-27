import { useEffect, useState } from "react";

/**
 * Keeps an element mounted while its exit transition runs. Spread `layer` on the outer element:
 * styles key off data-state, and a layer on its way out is already gone for keyboards and screen readers.
 */
export default function usePresence(open, exitMs = 200) {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open || !mounted) return undefined;
    const id = setTimeout(() => setMounted(false), exitMs);
    return () => clearTimeout(id);
  }, [open, mounted, exitMs]);

  const layer = { "data-state": open ? "open" : "closing", inert: !open, "aria-hidden": !open || undefined };
  return { mounted: open || mounted, layer };
}
