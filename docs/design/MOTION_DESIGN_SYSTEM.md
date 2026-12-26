# Shopwise+ — Motion Design System

## 1. Durations & Easing

| Token | Value | Usage |
|---|---|---|
| `--dur-fast` | `140ms` | Hover colors, border shifts, button feedback |
| `--dur-base` | `240ms` | Theme switches, tab transitions, dropdowns, card tilts |
| `--dur-slow` | `360ms` | Drawer/modal transitions |
| `--ease` | `cubic-bezier(0.22, 1, 0.36, 1)` | Natural decelerating curve (no exaggerated bounce) |

## 2. Implemented Motion Surfaces

1. **Progressive 3D Hero (`ProductScene.jsx`):** Damped pointer tilt (`±0.42 rad` Y, `±0.16 rad` X) on desktop fine pointers only; subtle ambient breath (`sin(t * 0.72) * 0.045`); fades smoothly over the eager WebP poster once rendered.
2. **Scroll-Driven Storytelling (`StoryShowcase.jsx`):** Natural `requestAnimationFrame`-throttled scroll progress (`0 → 1`) transitions camera depth and product angle across three real-catalog specification stages (`01`, `02`, `03`) with zero scroll hijacking or forced horizontal scrolling.
3. **Interactive 360° Product Viewer (`ProductModelViewer.jsx`):** `OrbitControls` with damping, touch rotation, zoom `+/−`, pause/play auto-rotate, reset view, and fullscreen expand — enabled exclusively for products with a verified 3D model.
4. **Product Card Perspective Tilt (`App.jsx`):** Restrained CSS 3D tilt (`±2.25°`) guarded behind `@media (hover: hover) and (pointer: fine)` — zero per-card WebGL canvases.

## 3. Accessibility & Performance Guards

- **`MotionContext.jsx`** honors OS `prefers-reduced-motion: reduce` automatically and adds a persistent **`Motion: Full / Reduced`** toggle in the footer (`localStorage: shopwise-motion`).
- When reduced motion is active, WebGL rAF loops do not mount (static studio photography displays instead) and CSS transitions collapse to `0.01ms`.
- **`IntersectionObserver`** and **`visibilitychange`** suspend 3D animation loops whenever a canvas leaves the viewport or the tab is backgrounded.
- **No large 3D chunks or models are precached** by `client/public/sw.js` (`shopwise-static-v3`).
