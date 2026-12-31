import { useLayoutEffect, useRef } from "react";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/**
 * When a column is added or removed, or rows fold away, the remaining cells slide to their new place.
 * Cells are matched by data-cell. Works on layout positions, so a second change can interrupt the first.
 */
export default function useTableFlip(reduced) {
  const ref = useRef(null);
  const places = useRef(new Map());

  useLayoutEffect(() => {
    const table = ref.current;
    if (!table) { places.current = new Map(); return; }
    const before = places.current;
    const after = new Map();
    const cells = [...table.querySelectorAll("[data-cell]")];
    // Layout positions ignore movement in progress, so an unrelated update does not disturb it.
    for (const el of cells) after.set(el.dataset.cell, { x: el.offsetLeft, y: "sticky" in el.dataset ? 0 : el.offsetTop });
    places.current = after;
    if (reduced || !before.size) return;
    for (const el of cells) {
      const from = before.get(el.dataset.cell);
      const to = after.get(el.dataset.cell);
      if (from && Math.abs(from.x - to.x) < 1 && Math.abs(from.y - to.y) < 1) continue;
      el.getAnimations().filter((a) => a.id === "table-flip").forEach((a) => a.cancel());
      const frames = from
        ? [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: "none" }]
        : [{ opacity: 0 }, { opacity: 1 }];
      el.animate(frames, { id: "table-flip", duration: from ? 280 : 200, easing: EASE });
    }
  });

  return ref;
}
