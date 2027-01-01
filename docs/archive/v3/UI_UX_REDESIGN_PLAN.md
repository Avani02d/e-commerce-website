# Shopwise+ v3.0 — UI/UX Redesign Plan

> Archived. Plan for v3.0.0.

**Branch:** `feature/premium-frontend-redesign` (from `main` @ `f8569b2`, tag `v2.1.0` preserved)  
**Target Release (after user review & approval):** `v3.0.0 — Premium Interactive Shopping Experience`

---

## 1. Initial UI/UX Audit (v2.1.0 Baseline)

| Area | Current State | Issues Identified | v3.0 Upgrade |
|---|---|---|---|
| **Product Visuals** | Colored CSS gradient rectangles with 2-word labels | Looks like a prototype instead of a real commercial storefront | **18 AI-generated studio/detail/lifestyle WebP images** (3 per product) + **1 editorial hero image** under `client/public/images/products/` |
| **Design System** | Inline hex values repeated across 1,068 lines of `styles.css` | Hard to maintain; inconsistent radii, shadows, borders, and theme transitions | Centralized CSS custom-property token architecture (`--bg`, `--surface`, `--surface-elevated`, `--ink`, `--muted`, `--accent`, `--border`, radii, shadows, spacing, motion) |
| **Typography** | `DM Sans` + `Playfair Display` | Solid foundation; display scale and hierarchy can be sharper across cards, modals, and tables | Refined **`Plus Jakarta Sans`** (clean modern geometric UI/body) + **`Instrument Serif` / `Playfair Display`** display accent italic only where appropriate; optimized weights |
| **Homepage** | Hero + 6-tile grid + recommendations + recent | Missing category showcase, feature pillars, AI companion intro, trust strip, and polished multi-column footer | Full editorial homepage: split image hero, trust/security strip, Shop by Category cards, Featured Products, Intelligent Discovery pillars, Recommendations, Recently Viewed, and structured footer |
| **Navigation** | Flat sticky header, wraps awkwardly on mobile | No scroll-state elevation, no mobile drawer, no quick search button, no account dropdown | Sticky glass-subtle scroll-aware navbar, active route highlights, quick search trigger, clean account dropdown menu, animated mobile slide-out drawer, crisp cart/wishlist count badges |
| **Product Cards** | Static gradient box, basic text meta | No real imagery, no hover secondary image crossfade, no quick-view modal, no micro-interaction feedback | AI-generated WebP imagery with smooth hover secondary-image swap & zoom, quick-view trigger, animated wishlist heart pop, rating pill, stock status, tactile Add-to-cart feedback |
| **Product Details** | Single image + basic thumbs | No fullscreen lightbox, no prev/next buttons, no mobile swipe, no quantity stepper, no sticky mobile buy bar | Multi-photo gallery with crossfade, prev/next arrows, swipe support, fullscreen lightbox with Escape/arrow keys, quantity stepper, tabbed/organized specs & reviews, sticky mobile purchase bar |
| **Cart & Wishlist** | Separate full pages only | No instant slide-over feedback when adding items | **Interactive Cart Drawer** (slide-in panel with thumbnails, steppers, live subtotal, Go to Cart & Checkout) **plus** enhanced full `/cart` and `/wishlist` pages with thumbnails & Move-to-Cart |
| **Quick View** | Not implemented | Users must leave the grid to read description or pick qty | Accessible **QuickViewModal** with focus trapping, Escape-key close, scroll locking, gallery preview, qty selector, Add-to-cart, Wishlist & full page link |
| **Toast Feedback** | Silent cart/wishlist actions | No confirmation when adding, removing, applying coupons, or encountering errors | Accessible **ToastContext** (`aria-live="polite"`) stacked cleanly away from chat/compare controls |
| **Compare Experience** | Text-only bottom bar + plain table | No product thumbnails in tray; differences aren't visually highlighted | Enhanced **CompareTray** with mini thumbnails + upgraded **ComparePage** with product images, spec difference highlighting, and clean mobile horizontal scroll |
| **AI Assistant** | Compact box | Plain text links inside replies | Premium expandable panel with **product thumbnail cards**, animated typing dots, starter prompts, mobile full-height bottom sheet, clear demo-fallback label |
| **Auth / Checkout / Account** | Single centered form | Generic appearance; no password visibility toggle; no checkout progress bar | Desktop split-screen auth with editorial photo, password show/hide toggle, step progress indicator on checkout with item thumbnails, polished order history cards |
| **Admin Dashboard** | Basic inline link row | Lacks cohesive navigation shell and interactive chart hover polish | Unified **AdminShell** with responsive collapsible sidebar nav across Analytics, Catalog, Orders, Coupons, Reviews, and Notifications + enhanced SVG bar tooltips |
| **Motion & Feedback** | Basic hover opacity | Missing entrance reveals, drawer/modal transitions, button feedback | Lightweight pure-CSS transform/opacity motion system (`100–400 ms`), zero layout thrashing, full `prefers-reduced-motion` compliance |
| **Offline PWA** | Simple cream card | Matches v2 palette | Refreshed to match v3.0 design tokens with clean light/dark system awareness |

## 2. Backend & Data Safety Contract

- **Zero breaking API changes:** All existing `/api/*` endpoints, Mongoose schemas, auth flows, payment guards, MongoDB rate limiting, and `CRON_SECRET` sweep remain untouched.
- **Additive Idempotent Image Migration:** `server/scripts/attachProductImages.js` updates **only** `image` and `images` fields for the 6 seeded products (never altering `_id`, `price`, `stock`, `reviews`, or `orders`). Frontend also maps local fallback photos cleanly by product name if a DB record lacks uploaded `images` yet (so Preview/local environments look studio-grade immediately without touching `shopwise-prod`!).
- **E2E Compatibility:** All existing heading names, button labels, ARIA labels, `.product-tile`, `.detail-copy h1`, `.compare-tray`, and route paths are preserved so all 5 Playwright suites keep passing.

## 3. Phased Execution

1. **Phase 1:** Audit, branch `feature/premium-frontend-redesign`, create 19 WebP images with an AI image service, create centralized design system & typography.
2. **Phase 2:** Homepage, sticky nav/drawer/account menu, search suggestions & chips, catalog filters, interactive product cards, product details gallery/lightbox.
3. **Phase 3:** Quick-view modal, cart drawer, toast notifications, wishlist, compare tray/page, AI assistant redesign, auth split-screen, stepped checkout, account dashboard.
4. **Phase 4:** Admin collapsible sidebar shell, polished charts, motion system, responsive (`320–1920px`), light/dark themes, accessibility, offline PWA refresh.
5. **Phase 5:** Automated & isolated E2E regression tests, fresh Lighthouse audits, `docs/screenshots/v3/preview/` captures, push branch, Vercel Preview verification, and docs (`DESIGN_SYSTEM.md`, `PRODUCT_IMAGE_ENHANCEMENT_REPORT.md`, `FRONTEND_REDESIGN_REPORT.md`, `FRONTEND_QA_REPORT.md`).
