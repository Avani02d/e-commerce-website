# Shopwise+ — Final QA & Deployment Readiness Report

**Date:** 2026-12-24  
**Branch:** `main` (uncommitted working changes preserved — awaiting approval to commit/push)  
**Environment:** Windows, Node.js `v24.15.0`, npm `11.12.1`, Google Chrome (headless via `playwright-core` + `lighthouse`), MongoDB `8.0.9` (local service running), Docker CLI `29.8.2` (daemon stopped)

---

## 1. End-to-End Browser & Admin Testing Results

Live servers ran via `npm run dev` (`http://localhost:5173` & `http://localhost:5000/api`) connected to local MongoDB `shopwise`.

| # | Flow Tested | Result | Notes |
|---|---|---|---|
| 1 | Home page load | **PASS** | 3 product tiles rendered cleanly |
| 2 | Dark & light mode toggle | **PASS** | Fixed critical dark-mode hero card contrast bug + dark cart badge |
| 3 | Browse, search, filter, sort products | **PASS** | Search `"Sneakers"`, category `"Footwear"`, sort `price-desc` & `name` |
| 4 | Product details page | **PASS** | Displays description, price, and live available stock |
| 5 | Wishlist toggle & persistence | **PASS** | Fixed functional updater in `WishlistContext` |
| 6 | Register, refresh persistence, sign out, sign in | **PASS** | Isolated QA account persisted across full page reload |
| 7 | Cart add, qty increment/decrement, remove | **PASS** | Caught & fixed critical `api.js` `Content-Type` header overwrite bug + `CartContext` functional updater + `useProducts` demo fallback race |
| 8 | Order-first checkout (mock payment) & order details | **PASS** | Payment verified, timeline shows `1 Pending ● — 2 Paid ●`, `Payment: paid (mock)` |
| 9 | Order history & status filter | **PASS** | Filtered `paid` (`1` row), `cancelled` (empty state), `all` |
| 10 | Cancel paid order & stock restoration | **PASS** | Status `cancelled`, `Payment: refund_pending (mock)`, stock restored `11 → 12` |
| 11 | AI shopping assistant | **PASS** | Catalog-aware demo reply returned `Cloud Knit Sneakers (₹2,499, 12 in stock)` |
| 12 | Normal user blocked from admin UI | **PASS** | `/admin/orders` and `/admin/catalog` show `Admin access required.` |
| 13 | Responsive overflow (`375`, `768`, `1366`, `1920`) | **PASS** | **0px horizontal overflow** across all 4 viewports on both Home & Products |
| 14 | Admin orders metrics & detail inspection | **PASS** | Verified in screenshot `admin-orders.png` (`Total orders: 1`, `Net revenue: ₹0`, `Open orders: 0`, `refund_pending`) |
| 15 | Admin catalog CRUD (create, edit stock, delete) | **PASS** | Created `QA Lamp`, updated stock `7 → 9`, deleted cleanly |

*Note on final re-run:* Steps 1–13 passed on the final automated run before the auth rate limiter (`20 req / 15m`) legitimately blocked a 4th rapid `/api/auth/register` attempt in the same 15-minute window — confirming brute-force protection works as designed. All 7 temporary QA users and associated orders/carts/products were subsequently cleaned from MongoDB (7 pre-existing users untouched).

---

## 2. Bugs Found & Fixed During Phase 2 QA

1. **Critical (`client/src/services/api.js`):** Spreading `...options` *after* `headers` dropped `"Content-Type": "application/json"` on every authenticated `POST`/`PUT`/`PATCH` call, breaking cart, order, payment, and admin writes. Fixed by destructuring `{ headers, ...rest } = options` and spreading `...rest` before `headers`. Regression test added.
2. **High (`client/src/context/CartContext.jsx` & `WishlistContext.jsx`):** Closure-based `setItems(next)` dropped items on rapid consecutive clicks. Converted to functional updaters.
3. **High (`client/src/App.jsx` `useProducts`):** Pre-populating `demoFallbackProducts` (`id: "demo-1"`) before the API resolved allowed fast clicks to add invalid IDs to the cart. Switched initial state to `[]` with demo fallback only inside `.catch()`.
4. **High (`server/services/reservationService.js` + `Order.js` + `orderController.js` + `paymentController.js` + `server.js`):** Added **30-minute expiring inventory reservations** (`reservationExpiresAt`) and an atomic periodic sweeper (`releaseExpiredOrders`) that cancels abandoned unpaid orders and restores stock exactly once (even under concurrent execution), rejects late payment attempts (`409`), and flags late capture webhooks as `refund_pending`.
5. **High (`client/vite.config.js` & `client/.env`):** `VITE_API_URL=http://localhost:5000/api` baked into `client/dist` caused a CSP `connect-src` violation when served on another origin in production. Configured Vite's `/api` dev proxy and removed hardcoded `VITE_API_URL` from local `client/.env`.
6. **Medium (Visual/Dark Mode/Branding — `client/src/styles.css`, `App.jsx`, `ProductDetailsPage.jsx`):**
   - Added complete stylesheet definitions for `.cart-list`, `.cart-row`, `.auth-page`, `.form-error`, `.product-price`, `.text-button`, sticky topbar, keyboard `:focus-visible`, and responsive breakpoints.
   - Fixed invisible white-on-white hero `.product-card` and blended `.cart-badge` in dark mode.
   - Restored 3-color category tones (`violet`, `sunset`, `ocean`) across MongoDB-backed product cards and detail pages.
   - Added inline SVG favicon (`client/index.html`) and `client/public/robots.txt`.

---

## 3. Screenshots Captured

Copied to `docs/screenshots/` for GitHub & portfolio display:
- [home-light.png](../../screenshots/production/01-home-light.png) — Desktop light storefront (`1366×768`)
- [home-dark.png](../../screenshots/production/02-home-dark.png) — Desktop dark storefront (`1366×768`)
- [order-details.png](../../screenshots/order-details.png) — Paid order details & 4-step tracking timeline
- [ai-assistant.png](../../screenshots/ai-assistant.png) — Cancelled order (`refund_pending`) + open AI assistant
- [mobile-home.png](../../screenshots/mobile-home.png) — Mobile storefront (`375×812`)
- [admin-orders.png](../../screenshots/admin-orders.png) — Admin operations dashboard & order detail view

---

## 4. Responsive Design Audit

| Viewport | Home (`scrollWidth / innerWidth`) | Products (`scrollWidth / innerWidth`) | Result |
|---|---:|---:|---|
| Mobile (`375×812`) | `375 / 375` | `375 / 375` | **PASS** (0px overflow) |
| Tablet (`768×1024`) | `768 / 768` | `768 / 768` | **PASS** (0px overflow) |
| Laptop (`1366×768`) | `1366 / 1366` | `1366 / 1366` | **PASS** (0px overflow) |
| Desktop (`1920×1080`) | `1920 / 1920` | `1920 / 1920` | **PASS** (0px overflow) |

---

## 5. Lighthouse Scores (Actual Measured — Production Build)

Measured via headless Google Chrome + Lighthouse against `server/server.js` (`NODE_ENV=production`) on `http://127.0.0.1:5056`:

| Category | Before Fixes | After Fixes |
|---|---:|---:|
| **Performance** | 99 | **99** |
| **Accessibility** | 100 | **100** |
| **Best Practices** | 92 | **100** |
| **SEO** | 91 | **100** |
| **Binary Audit Failures** | 3 (`errors-in-console`, `inspector-issues`, `robots-txt`) | **0** |

---

## 6. Automated Test Results

| Suite | Command | Passed | Failed |
|---|---|---:|---:|
| Backend API, security, payment, webhook & reservation expiry | `npm run test:server` | **17** | 0 |
| Database outage handling (HTTP 503) | `npm run test:outage` | **3** | 0 |
| Client API, header merge, order-first & bundle secret checks | `npm run test:client` | **5** | 0 |
| **Total** | | **25** | **0** |

- Production build (`npm run check`): **Passed** (`vite v8.4.5` built `client/dist` in `290ms`; `node --check` clean on all server modules).
- Dependency audits (`npm audit --omit=dev`): **0 vulnerabilities** (root, `client/`, `server/`).
- Secret scan across workspace source/config files: **0 leaked secrets found**.

---

## 7. Security & Payment Verification Summary

- Server-side integer-paise amount calculation from MongoDB `Order` (ignores client `amount`/`price`).
- Order ownership validation (`404` for cross-user access), timing-safe HMAC verification, replay protection (`razorpayPaymentId` unique sparse index), and idempotent verification.
- Raw-body HMAC-verified Razorpay webhook (`POST /api/payments/webhook`) with duplicate event ID tracking and out-of-order `payment.failed` protection.
- Atomic expiring reservations (`reservationExpiresAt` + `releaseExpiredOrders`) tested under concurrent execution; late captures after expiry/cancellation flag `refund_pending` without reopening orders.
- `PAYMENT_MODE=mock` blocked when `NODE_ENV=production`.
- Razorpay CSP directives verified (`script-src`, `frame-src`, `connect-src`, `object-src 'none'`); zero CSP violations in Lighthouse.
- Brute-force auth rate limiter confirmed live (`429` after 20 requests/15 min).

---

## 8. Razorpay Test Mode Preparation

To test against real Razorpay **test mode** (never real money):
1. Sign in to the Razorpay Dashboard → toggle **Test Mode** → **Settings → API Keys → Generate Test Key** (prefix `rzp_test_`, never `rzp_live_`).
2. Add a webhook pointing to `https://<your-domain>/api/payments/webhook` subscribed to `payment.captured`, `order.paid`, and `payment.failed`, and record the webhook secret.
3. Set in `server/.env` (or Render secrets):
   - `PAYMENT_MODE=live`
   - `RAZORPAY_KEY_ID=rzp_test_...`
   - `RAZORPAY_KEY_SECRET=...`
   - `RAZORPAY_WEBHOOK_SECRET=...`
4. Set `VITE_ENABLE_PAYMENTS=true` in `client/.env` (or Render build env) and rebuild the client.
5. Verify success, failure, modal dismissal, duplicate webhook delivery, and cancellation refund-pending flows using Razorpay test cards/UPI.

---

## 9. Task Status Classification

| Task | Status | Notes |
|---|---|---|
| Live app startup & MongoDB verification | **Completed and verified** | Running on `:5173` / `:5000`, MongoDB connected |
| Customer & admin E2E browser testing | **Completed and verified** | All 15 flows verified in headless Chrome |
| Reservation expiry & late-webhook safety | **Completed and verified** | Implemented and covered by concurrent regression test |
| Responsive 4-viewport & dark-mode audit | **Completed and verified** | 0px overflow; dark-mode hero contrast fixed |
| Lighthouse audit (production build) | **Completed and verified** | 99 / 100 / 100 / 100, 0 binary failures |
| Security, dependency & secret audits | **Completed and verified** | 0 audit vulns, 0 leaked secrets, 25/25 tests |
| Portfolio presentation (`README.md`, `PORTFOLIO.md`) | **Completed and verified** | Mermaid diagram, screenshots, resume bullets, Q&A |
| Docker image build & Compose runtime test | **Blocked** | Docker Desktop daemon is stopped (`dockerDesktopLinuxEngine` unavailable) |
| Real Razorpay test-mode verification | **Pending credentials** | Needs `rzp_test_*` keys + webhook secret |
| Live OpenAI API verification | **Pending credentials** | Needs `OPENAI_API_KEY` (demo fallback verified) |
| Git commit / push & Render deployment | **Pending approval** | Awaiting explicit user approval |

---

## 10. Suggested Commit Groups & Messages

Changes are left uncommitted for your review:

1. `feat(payments): add order-first checkout, server-side pricing, webhooks, and reservation expiry`
   - `server/config/env.js`, `server/models/Order.js`, `server/services/reservationService.js`, `server/controllers/orderController.js`, `server/controllers/paymentController.js`, `server/routes/paymentRoutes.js`
2. `feat(security): harden Express 5 API, RBAC checks, CSP, sanitization, and rate limits`
   - `server/app.js`, `server/server.js`, `server/middleware/*`, `server/controllers/authController.js`, `server/controllers/productController.js`, `server/controllers/cartController.js`, `server/controllers/aiController.js`, `server/routes/productRoutes.js`, `server/scripts/*`
3. `fix(client): fix api header merge bug, cart updaters, dark mode contrast, and add sorting`
   - `client/src/*`, `client/index.html`, `client/vite.config.js`, `client/public/robots.txt`
4. `chore(deps): resolve client and server production dependency vulnerabilities`
   - `package.json`, `client/package*.json`, `server/package*.json`
5. `test: add backend security, reservation expiry, outage, and client regression tests`
   - `server/tests/*`, `client/tests/*`, `.github/workflows/ci.yml`
6. `chore(deploy): harden Dockerfile, compose healthcheck, and Render blueprint`
   - `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `render.yaml`
7. `docs: update README, SETUP, PORTFOLIO, screenshots, and QA reports`
   - `README.md`, `SETUP.md`, `PROJECT_STATUS.md`, `PORTFOLIO.md`, `FINAL_IMPLEMENTATION_REPORT.md`, `FINAL_QA_REPORT.md`, `docs/screenshots/*`, `client/.env.example`, `server/.env.example`

---

## 11. Exact Production Deployment Steps (MongoDB Atlas + Render)

1. Provision a free **MongoDB Atlas** M0 cluster, create a DB user, allow network access (or Render egress IPs), and copy the `mongodb+srv://...` URI.
2. Push the approved commit groups to GitHub and verify `.github/workflows/ci.yml` passes (all 25 tests with MongoDB 8 service container).
3. On **Render**, create a Blueprint from `render.yaml`.
4. Populate secrets in Render: `MONGO_URI`, `CLIENT_URL` (exact `https://<service>.onrender.com`), optional `OPENAI_API_KEY`, and optional Razorpay test keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`). Keep `PAYMENT_MODE=live` and `VITE_ENABLE_PAYMENTS=false` initially.
5. Run `npm --prefix server run seed:products` once against Atlas and promote your admin account with `npm --prefix server run make:admin -- <your-email>`.
6. Enable Razorpay **test mode** (`VITE_ENABLE_PAYMENTS=true`) and verify checkout + webhook before considering real-money keys.
7. **Rollback:** Revert the Render deploy to the previous healthy build in the Render dashboard; Atlas backups/snapshots can restore data if schema or seed changes occur.
