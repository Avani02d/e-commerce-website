# Shopwise+ — Vercel Live Production QA Report

> Archived. Results of v2.1.0.

**Target URL:** https://shopwise-plus.vercel.app  
**Date:** 2026-12-26  
**Environment:** Vercel Hobby (`bom1` Mumbai) + MongoDB Atlas M0 (`shopwise-prod`)  
**Mode:** Strictly non-destructive (zero synthetic users or orders persisted in `shopwise-prod`)

---

## 1. Live Automated QA Results (`17 / 17 PASS`)

| # | Check | Status | Details |
|---:|---|---|---|
| 1 | Live `/api/health` | **PASS** | `HTTP 200`, `263 ms`, `runtime=vercel-serverless`, `database=connected` |
| 2 | Homepage loads (light mode) | **PASS** | `9` product tiles rendered |
| 3 | Dark mode toggle | **PASS** | `theme=dark` toggled cleanly |
| 4 | Product catalog loads | **PASS** | `6` live Atlas products returned |
| 5 | Natural-language search | **PASS** | `GET /api/products?q=headphones+under+2500` returned `6` ranked matches |
| 6 | Product details & reviews view | **PASS** | Rendered `Ceramic Pour-Over Mug` |
| 7 | Product comparison page | **PASS** | Rendered `Select 2 to 4 products.` |
| 8 | AI assistant grounded demo fallback | **PASS** | `mode=demo`, live catalog response |
| 9 | Auth providers & login page | **PASS** | `{"local":true,"googleEnabled":false,"googleClientId":null,"passwordResetEnabled":false}` |
| 10 | Wishlist & cart pages render | **PASS** | Guest views clean |
| 11 | API security boundaries & disabled payments | **PASS** | `admin=401`, `orders=401`, `cron=401`, `webhook=503`, unknown `/api/*` = `404` JSON |
| 12 | PWA manifest & SW exclusions | **PASS** | `sw=true`, `cached=8` static assets, `privateLeaks=false` |
| 13 | PWA offline fallback renders | **PASS** | Branded CSP-clean `/offline.html` |
| 14 | Responsive mobile (`375×812`) | **PASS** | `home 375/375`, `products 375/375` (`0px` overflow) |
| 15 | Responsive tablet (`768×1024`) | **PASS** | `home 768/768`, `products 768/768` (`0px` overflow) |
| 16 | Responsive laptop (`1366×768`) | **PASS** | `home 1366/1366`, `products 1366/1366` (`0px` overflow) |
| 17 | Responsive desktop (`1920×1080`) | **PASS** | `home 1920/1920`, `products 1920/1920` (`0px` overflow) |

- **Console errors:** `0`
- **Page errors:** `0`
- **Unexpected failed requests:** `0`

*(Authenticated mutation flows — registration, demo COD checkout, order cancellation, stock restoration, coupon concurrency, PDF downloads, reviews, admin analytics, and CSV exports — were verified separately by **`55 / 55` server integration tests** and **`65 / 65` isolated E2E browser tests** against temporary local MongoDB databases so `shopwise-prod` stays spotless.)*

---

## 2. HTTP Latency & Security Headers Sample

- **`X-Vercel-Id`:** `bom1::bom1::...` (Edge CDN + Serverless Function co-located in Mumbai)
- **`GET /api/health`:** `158 ms` warm (`263 ms` first QA fetch)
- **`GET /api/products`:** `155 ms` (`3,802 B`)
- **`GET /api/recommendations`:** `152 ms` (`8,432 B`)
- **`GET /`:** `140 ms` (`1,559 B`)
- **`GET /compare`:** `120 ms` (`1,559 B`)
- **`GET /sw.js`:** `127 ms` (`Cache-Control: no-cache, no-store, must-revalidate`, `Service-Worker-Allowed: /`)
- **Security Headers Verified:** `Strict-Transport-Security: max-age=31536000; includeSubDomains`, Helmet CSP (`script-src-attr 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Ratelimit: "300-in-15min"; r=291`.

---

## 3. Live Lighthouse Audit Results

| Page | Preset | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | SI | Root TTFB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Homepage | Mobile | **`99`** | `100` | `100` | `100` | `1.7 s` | `1.7 s` | `0 ms` | `0.005` | `1.7 s` | `30 ms` |
| Homepage | Desktop | **`100`** | `100` | `100` | `100` | `0.6 s` | `0.6 s` | `0 ms` | `0.002` | `0.6 s` | `30 ms` |
| Product Catalog | Mobile | **`99`** | `100` | `100` | `100` | `1.7 s` | `1.7 s` | `0 ms` | **`0`** | `1.7 s` | `30 ms` |
| Product Details | Mobile | **`93`** | `100` | `100` | `100` | `1.7 s` | `2.7 s` | `0 ms` | `0.099` | `1.7 s` | `30 ms` |

---

## 4. Captured Screenshots (`docs/screenshots/vercel/production/`)

- `01-home-light.png` — Homepage (light mode)
- `02-home-dark.png` — Homepage (dark mode)
- `03-products.png` — Product catalog (6 live Atlas products)
- `04-semantic-search.png` — Natural-language budget search
- `05-product-details-reviews.png` — Product details & reviews view
- `06-compare.png` — Side-by-side product comparison
- `07-ai-assistant.png` — Catalog-aware AI shopping assistant
- `08-login-oauth.png` — Sign-in page (Google OAuth gracefully disabled)
- `09-wishlist.png` — Wishlist view
- `10-cart.png` — Shopping cart view
- `11-pwa-offline.png` — CSP-clean PWA offline fallback
- `12-mobile-home.png` — Responsive mobile homepage (`375×812`)
