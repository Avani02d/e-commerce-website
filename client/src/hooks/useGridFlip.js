import { useLayoutEffect, useRef } from "react";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/**
 * When filters or sorting change, products slide from their old place to the new one.
 * Reads layout positions (not transforms), so a second change mid-move starts from where things are.
 */
export default function useGridFlip(reduced) {
  const ref = useRef(null);
  const places = useRef(new Map());

  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) {
      places.current = new Map();
      return;
    }
    const before = places.current;
    const after = new Map();
    const items = [...grid.children].filter((el) => el.dataset.flipId);
    for (const el of items) after.set(el.dataset.flipId, { left: el.offsetLeft, top: el.offsetTop });
    places.current = after;
    if (reduced || before.size === 0) return;

    for (const el of items) {
      const from = before.get(el.dataset.flipId);
      const to = after.get(el.dataset.flipId);
      if (from && from.left === to.left && from.top === to.top) continue;
      el.getAnimations().filter((a) => a.id === "flip").forEach((a) => a.cancel());
      const frames = from
        ? [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: "none" }]
        : [{ opacity: 0, transform: "scale(0.97)" }, { opacity: 1, transform: "none" }];
      el.animate(frames, { id: "flip", duration: from ? 320 : 240, easing: EASE });
    }
  });

  return ref;
}
