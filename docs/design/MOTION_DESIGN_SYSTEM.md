# Shopwise+ motion system

One rule decides whether something moves: motion answers a person's action, or it shows the product. Nothing loops, floats or bounces to fill space, and no section fades in on scroll.

## Timing

| Use | Value |
|---|---|
| Press feedback, hover colour | `140ms` (`--dur-fast`) |
| State changes | `240ms` (`--dur-base`) |
| Surfaces opening | `240–280ms` |
| Surfaces closing | `180–200ms`, always shorter than opening |
| Things that arrive | `--ease` `cubic-bezier(0.22, 1, 0.36, 1)` |
| Things that travel or wipe | `--ease-move` `cubic-bezier(0.77, 0, 0.175, 1)` |

Drawers, dialogs and trays use CSS transitions with `@starting-style`, so they can reverse half-way. Page-level styles are in `client/src/styles/motion.css`.

## Inventory

| Where | What moves | Code |
|---|---|---|
| Home hero | Image dissolves into the 3D model, which turns to its hero pose while the key light and reflections sweep in (1.2 s, once) | `StageScene.jsx`, `createStageScene.js` |
| Home hero | Camera and key light follow the cursor by a few degrees (mouse only) | `createStageScene.js` |
| Scroll story | Camera moves to cushion, headband, microphone, then price and Add to cart. Each line lands as the camera settles | `StageScene.jsx` |
| 3D viewer | Drag or swipe to turn, damped; buttons, keys, zoom and reset ease; two hotspots move the camera to a part. Lamp: light and shade. Tumbler: lid. Earbuds: case | `ProductModelViewer.jsx` |
| Product cards | Photo leans up to 2.25°; second photo wipes in; quick-view button appears | `App.jsx`, `motion.css` |
| Card to product page | The card's photo grows into the gallery photo (View Transitions API) | `utils/motion.js` |
| Product gallery | Next photo wipes in from the side you are heading to; hover magnifies; full-size view opens and closes | `ProductDetailsPage.jsx` |
| Filter and sort | Products slide from old place to new; new ones fade in | `useGridFlip.js` |
| Show more | New products arrive as one group, first to last, within 370 ms | `useGridFlip.js` |
| Homepage showcase | Next picture wipes in from the side you are heading to; the words follow. Only the visitor changes it | `Showcase.jsx` |
| Departments | The picture follows the cursor by up to 9 px inside its frame (mouse only) | `App.jsx`, `motion.css` |
| Add to comparison | The photo shrinks into its place in the tray | `utils/motion.js` |
| Comparison table | Columns slide when a product is added or removed; rows close the gap | `useTableFlip.js` |
| Cart numbers | Changed digits roll up or down; at rest the number is plain text | `RollingNumber.jsx` |
| Cart rows | The remaining rows close the gap when one is removed | `useGridFlip.js` |
| Search | A line runs under the field while results load; filter summary eases in | `motion.css` |
| Wishlist | Heart presses in when an item is saved, not on page load | `App.jsx` |
| Add to cart | A copy of the photo travels to the bag; the count pops; button confirms | `utils/motion.js` |
| Cart, mobile menu, quick view, full-size photo | Slide or scale in and out | `usePresence.js` |
| Navigation | Copper line slides to the current page; later pages fade in over 180 ms | `App.jsx` |
| Compare | Tray and chips ease in and out; differing rows are tinted after the table appears | `motion.css` |
| Checkout | Progress line advances when shipping is complete and when the order is placed; tick draws itself | `App.jsx` |
| Order tracking | Line draws to the current status, dots follow | `motion.css` |
| Messages | Drop in, lift out | `ToastContext.jsx` |
| Theme | New theme opens as a circle from the button; 3D lights dim with it | `ThemeContext.jsx`, `studio.js` |

## Scroll story

- The section is `250svh` tall with a `position: sticky` view inside it: one and a half screens of extra scrolling. Its height is in the first paint, so nothing jumps when 3D loads.
- GSAP ScrollTrigger only reads the scroll position (`scrub: 0.5`). It never moves or slows the page.
- "Skip to products" is always visible. Focusing a control in a scene brings that scene into view.
- It runs with a mouse or trackpad on windows at least 1024 × 600 px. Everywhere else the same text and photos are a normal section.

## Who gets what

| Situation | Result |
|---|---|
| Phone | Images. No 3D code is downloaded until the 3D tab is opened |
| Tablet | 3D hero, no pinned story, lighter model, no shadow map |
| Reduced motion (system setting or footer switch) | Images on the homepage, no story, instant state changes. The 3D viewer still works and does not spin by itself |
| Two cores or fewer, 2 GB memory or less, or data saver | Images on the homepage |
| 3D draws too slowly (over 50 ms per frame, measured before it is shown) | First fewer pixels and no moving shadow. If still slow, images on the homepage for the rest of the session |
| WebGL missing or lost | Images, everywhere |
| Browser without View Transitions or `@starting-style` | Same interface, instant changes |

## Rules for new motion

1. Animate `transform`, `opacity` or `clip-path`.
2. Closing layers use `usePresence`: its `layer` props also make them inert, so nothing on its way out can be focused.
3. Dialogs use `useDialogFocus`: focus moves in, stays in, and returns.
4. Hover effects sit behind `(hover: hover) and (pointer: fine)`.
5. 3D draws only when something changes. No idle animation loops.
6. Add a check to `e2e/motion.e2e.mjs`.
