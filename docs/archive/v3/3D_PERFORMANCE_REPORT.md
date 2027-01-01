# Shopwise+ — 3D Redesign Performance & QA Report

> Archived. Results of v3.0.0. The `sprint1` to `sprint4` suites have descriptive names today, see [Testing](../../guides/TESTING.md).

**Branch:** `feature/cinematic-3d-motion-redesign`  
**Date:** 2026-12-26  
**Environment:** Local production build (`vite build`, `npm run audit:lighthouse`, isolated Playwright E2E)

---

## 1. Optimization Progression (Local Production-Build Lighthouse)

| Page | Preset | Eager Dual-WebGL | Deferred WebGL | **Decoupled Poster (Final)** | A11y / BP / SEO | Final Key Vitals |
|---|---|---:|---:|---:|---:|---|
| Homepage | Desktop | `89` (`TBT 240 ms`) | `98` (`TBT 30 ms`) | **`99`** | `100 / 100 / 100` | `FCP 0.5 s` · `LCP 0.9 s` · `TBT 0 ms` · `CLS 0` · `SI 0.5 s` |
| Homepage | Mobile | `56` (`TBT 1,000 ms`) | `79` (`TBT 30 ms`) | **`87`** | `100 / 100 / 100` | `FCP 1.5 s` · `LCP 4.1 s` · `TBT 20 ms` · `CLS 0` · `SI 1.5 s` |
| Product Catalog | Mobile | `85` | `79` | **`82`** | `100 / 100 / 100` | `FCP 1.5 s` · `LCP 4.4 s` · `TBT 30 ms` · `CLS 0.095` |
| Product Details | Mobile | `85` | `84` | **`85`** | `100 / 100 / 100` | `FCP 1.5 s` · `LCP 4.2 s` · `TBT 40 ms` · `CLS 0.072` |

### What Drove the Gains
1. **Removed global `hero-editorial.webp` `<link rel="preload">`** from `client/index.html` — freed Slow 4G bandwidth on `/products` and `/products/:id`.
2. **Deferred WebGL shader/IBL compilation** (`ProductScene.jsx`) until near-viewport + post-paint idle — cut mobile `TBT` by **98%** (`1,000 ms → 20 ms`) and desktop `TBT` to **`0 ms`**.
3. **Decoupled eager WebP poster from `React.lazy`** — ensured initial paint never waits on Three.js (`buildHeadphones.js`, `142.36 kB` gzip) and skipped hero WebGL auto-mount on narrow touch devices (`< 768px`, while keeping full interactive 3D available under the product page **"3D view"** tab).

### Honest Comparison vs. Historical Live `v2.1.0` Vercel Baseline
- Live `v2.1.0` on Vercel Edge CDN (`bom1`): Home Desktop `100`, Home Mobile `99`, Products Mobile `99`, Product Detail Mobile `93` (`30 ms` root TTFB).
- Local simulated Slow 4G adds ~1.5–2.0 s latency relative to `bom1` CDN; live Vercel Preview/Production Lighthouse should be measured after deployment to verify final real-world scores against the `v2.1.0` baseline.

---

## 2. Automated & Browser QA Results

| Suite | Result | Notes |
|---|---|---|
| `npm run check` (build + 34 syntax checks) | **PASS** (`241 ms` build, `61` modules) | Clean |
| `npm test` (DB outage + client security) | **8 / 8 PASS** | Clean |
| `npm run test:server` (16 suites incl. serverless) | **55 / 55 PASS** | Clean |
| `npm run test:e2e:all` (`shopwise` 18/18, `sprint1` 9/9, `sprint2` 12/12, `sprint3` 13/13, `sprint4` 13/13) | **65 / 65 PASS** | `0` page errors, `0` unexpected failed (`1` expected invalid-coupon `404` in Sprint 2) |
| WebGL Visual & Responsive QA (`320–1920px`, 6 shots) | **PASS** | `0` console, `0` page, `0` horizontal overflows |

**Total Automated + Browser Checks:** **128 / 128 PASS**

---

## 3. Code-Split Bundle Budget

| Chunk | Minified | Gzip | Scope |
|---|---:|---:|---|
| `index.js` | `357.48 kB` | `107.03 kB` | Initial storefront (`+1.25 kB` gzip vs. prior v3.0) |
| `index.css` | `63.26 kB` | `12.07 kB` | Design system & editorial/3D styles |
| `ProductScene.js` | `4.61 kB` | `2.18 kB` | Lazy on Home (desktop / near-viewport) |
| `ProductModelViewer.js` | `24.44 kB` | `6.17 kB` | Lazy on Headphones **"3D view"** tab |
| `buildHeadphones.js` (Three.js + PBR model) | `572.33 kB` | `142.36 kB` | Async chunk — zero bytes on catalog/cart/compare/admin |
