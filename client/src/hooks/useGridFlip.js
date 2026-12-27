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

    // Products added below an unchanged list arrive as one short group, first to last.
    const appended = items.length > before.size && items.slice(0, before.size).every((el) => {
      const was = before.get(el.dataset.flipId);
      const is = after.get(el.dataset.flipId);
      return was && was.left === is.left && was.top === is.top;
    });
    items.forEach((el, i) => {
      const from = before.get(el.dataset.flipId);
      const to = after.get(el.dataset.flipId);
      if (from && from.left === to.left && from.top === to.top) return;
      el.getAnimations().filter((a) => a.id === "flip").forEach((a) => a.cancel());
      const frames = from
        ? [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: "none" }]
        : [{ opacity: 0, transform: "scale(0.97)" }, { opacity: 1, transform: "none" }];
      const nth = Math.min(i - before.size, 5);
      const delay = appended ? nth * 34 - nth * nth * 2 : 0; // shrinking gaps, 120 ms at most
      el.animate(frames, { id: "flip", duration: from ? 320 : 240, delay, fill: "backwards", easing: EASE });
    });
  });

  return ref;
}
