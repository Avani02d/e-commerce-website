# Shopwise+ v3.0 — Frontend QA & Lighthouse Report

> Archived. Results of v3.0.0. The `sprint1` to `sprint4` suites have descriptive names today, see [Testing](../../guides/TESTING.md).

**Branch:** `feature/premium-frontend-redesign`  
**Date:** 2026-12-26  
**Scope:** Automated tests, all 5 isolated Playwright E2E suites, `320–1920px` visual/image audit, and local production-build Lighthouse

---

## 1. Automated & Isolated E2E Results (`128 / 128 PASS`)

| Suite | Result | Console / Page / Failed |
|---|---|---|
| `npm run check` (Vite build + `node --check`) | **PASS** (`241 ms` build, `10.72 kB` gzip CSS, `105.78 kB` gzip JS) | Clean |
| `npm test` (DB outage + client security) | **8 / 8 PASS** | Clean |
| `npm run test:server` (6 suites incl. `vercel-serverless.test.js`) | **55 / 55 PASS** | Clean |
| `e2e/shopwise.e2e.mjs` (Core storefront, mock pay, admin CRUD) | **18 / 18 PASS** | `0 / 0 / 0` |
| `e2e/sprint1.e2e.mjs` (NL search, recs, compare, multi-turn chat) | **9 / 9 PASS** | `0 / 0 / 0` |
| `e2e/sprint2.e2e.mjs` (Reviews, coupons, OAuth fallback, moderation) | **12 / 12 PASS** | `1* / 0 / 0` |
| `e2e/sprint3.e2e.mjs` (Analytics, PDF, CSV, outbox, upload, tablet) | **13 / 13 PASS** | `0 / 0 / 0` |
| `e2e/sprint4.e2e.mjs` (PWA, SW exclusions, lazy routes, Razorpay test) | **13 / 13 PASS** | `0 / 0 / 0` |
| Visual QA (`v3-screenshots.mjs`: 12 shots, `320–1920px`) | **PASS** | `0` console, `0` page, `0` broken images, `0` overflows |

*\*Expected `404` console entry from Sprint 2's invalid-coupon negative test.*

## 2. Issues Found & Fixed During QA

1. **Auth Password Accessibility:** `<button aria-label="Show password">` inside `<label>` concatenated the input's accessible name. Refactored to explicit `<label htmlFor="auth-password">` sibling.
2. **Search Meta Flash:** `.filter-meta` temporarily reused `.search-meta` before debounced search resolved; split cleanly into `.filter-meta` so `.search-meta` reflects only completed hybrid-search responses.
3. **Toast Overlap on Cart Drawer:** Moved `.toast-stack` from right edge to centered top pill (`left: 50%; transform: translateX(-50%)`) so it never obscures the Cart Drawer or AI panel.
4. **Compare Tray Redundancy:** Hidden automatically on `/compare`.
5. **`320px` & `768px` Responsive Overflow:** Tightened ultra-small header spacing at `<=390px` (fixed `326/320`) and moved desktop nav collapse to `860px` (fixed `792/768` tablet overflow on Admin Analytics).
6. **Hero LCP Animation Delay:** Removed `opacity: 0` `fade-up` entrance from `.hero-visual` and added preload + explicit dimensions (`home-mobile` jumped **`83 → 98`**, LCP **`4.6 s → 2.2 s`**).
7. **Unified Admin Navigation:** Added collapsible `AdminSidebar` across all 6 admin pages (`Analytics`, `Catalog`, `Orders`, `Coupons`, `Reviews`, `Notifications`).
8. **Minor Text Polish:** Removed literal backticks around `GOOGLE_CLIENT_ID` in the disabled OAuth helper copy.

## 3. Local Production-Build Lighthouse Results

| Page | Preset | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Homepage | Desktop | **`100`** | `100` | `100` | `100` | `0.5 s` | `0.6 s` | `0 ms` | `0.006` |
| Homepage | Mobile | **`98`** | `100` | `100` | `100` | `1.5 s` | `2.2 s` | `20 ms` | `0.003` |
| Product Catalog | Mobile | `78` | `100` | `100` | `100` | `1.5 s` | `4.4 s` | `30 ms` | `0.147` |
| Product Details | Mobile | `84` | `100` | `100` | `100` | `1.5 s` | `4.4 s` | `60 ms` | `0.067` |

**Honest Residual Performance Notes (to re-measure on Vercel Preview `bom1`):**
- `products-mobile` (`78`, CLS `0.147`, LCP `4.4 s`) and `product-detail-mobile` (`84`, LCP `4.4 s`) reflect local simulated Slow 4G where the global `<link rel="preload" href="/images/products/hero-editorial.webp">` in `index.html` competes for bandwidth on non-home routes, plus minor skeleton-to-card text height variance on `/products`. Live Vercel Edge CDN audits should be executed after Preview deployment before approving merge to `main`.
- **Accessibility, Best Practices, and SEO scored `100 / 100 / 100` on all 4 audited pages.**
