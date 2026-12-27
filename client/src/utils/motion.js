import { flushSync } from "react-dom";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const isReduced = () => document.documentElement.dataset.motion === "reduced";

/**
 * Runs a state change inside a native view transition when the browser has one.
 * The change itself always happens, and the page stays clickable while the transition plays.
 */
export function withViewTransition(kind, change) {
  const root = document.documentElement;
  if (!document.startViewTransition || isReduced() || document.hidden) {
    change();
    return null;
  }
  root.dataset.transition = kind;
  const transition = document.startViewTransition(() => flushSync(change));
  transition.ready.catch(() => {});
  transition.finished.catch(() => {}).then(() => {
    if (root.dataset.transition === kind) delete root.dataset.transition;
  });
  return transition;
}

/** A copy of the product photo travels to the bag button, so it is clear where the item went. */
export function flyToCart(source) {
  fly(source, document.querySelector(".drawer-bag-btn"), { endScale: 0.14, endOpacity: 0.2 });
}

/** The product photo shrinks into its place in the comparison tray. Call right after adding it. */
export function flyToTray(source, id) {
  if (!source || isReduced()) return;
  // The tray is drawn by React after the click, so its new entry exists one frame later.
  requestAnimationFrame(() => {
    const place = document.querySelector(`.compare-chip[data-id="${CSS.escape(String(id))}"] img`);
    if (!place) return;
    // The tray may still be rising; aim at where it will rest.
    const tray = place.closest(".compare-tray");
    const rising = new DOMMatrixReadOnly(getComputedStyle(tray).transform).m42;
    fly(source, place, { endScale: "fit", endOpacity: 1, shiftY: -rising });
    place.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 480 });
  });
}

function fly(source, target, { endScale, endOpacity, shiftY = 0 }) {
  if (!source || !target || isReduced() || !source.animate) return;
  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!from.width || !to.width || from.bottom < 0 || from.top > window.innerHeight) return;

  const size = Math.min(from.width, 132);
  const x = from.left + (from.width - size) / 2;
  const y = Math.max(from.top + (from.height - size) / 2, 72);
  const ghost = document.createElement("img");
  ghost.src = source.currentSrc || source.src;
  ghost.alt = "";
  ghost.className = "cart-ghost";
  Object.assign(ghost.style, { width: `${size}px`, height: `${size}px`, left: `${x}px`, top: `${y}px` });
  document.body.appendChild(ghost);

  const dx = to.left + to.width / 2 - (x + size / 2);
  const dy = to.top + shiftY + to.height / 2 - (y + size / 2);
  ghost
    .animate(
      [
        { transform: "none", opacity: 1 },
        { transform: `translate(${dx * 0.55}px, ${dy * 0.8 - 24}px) scale(0.5)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) scale(${endScale === "fit" ? to.width / size : endScale})`, opacity: endOpacity }
      ],
      { duration: 520, easing: EASE }
    )
    .finished.catch(() => {})
    .then(() => ghost.remove());
}

const isPlainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.defaultPrevented;

/** Resolves once `ready()` is true, or after a short limit so a slow page never holds the visitor. */
function until(ready, limit = 400) {
  return new Promise((resolve) => {
    if (ready()) return resolve();
    const done = () => {
      observer.disconnect();
      clearTimeout(timer);
      resolve();
    };
    const observer = new MutationObserver(() => ready() && done());
    const timer = setTimeout(done, limit);
    observer.observe(document.getElementById("content") || document.body, { childList: true, subtree: true, attributes: true });
    return undefined;
  });
}

/** Opens a product page from a card: the card's photo grows into the gallery photo. */
export function openProduct(event, { navigate, product, path, photo }) {
  if (!isPlainClick(event)) return;
  event.preventDefault();
  const go = () => navigate(path, { state: { product } });
  const box = photo?.getBoundingClientRect();
  if (!document.startViewTransition || isReduced() || !box || box.bottom < 0 || box.top > window.innerHeight) {
    go();
    return;
  }
  const root = document.documentElement;
  const NAME = "view-transition-name";
  const current = document.querySelector(".detail-image.has-photo img");
  current?.style.setProperty(NAME, "none");
  photo.style.setProperty(NAME, "product-photo");
  root.dataset.transition = "product";
  const transition = document.startViewTransition(async () => {
    go();
    await until(() => window.location.pathname === path && document.querySelector(".detail-copy h1")?.textContent === product.name);
    photo.style.removeProperty(NAME);
    current?.style.removeProperty(NAME);
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  transition.updateCallbackDone.catch(() => {});
  transition.ready.catch(() => {});
  transition.finished.catch(() => {}).then(() => {
    if (root.dataset.transition === "product") delete root.dataset.transition;
  });
}
