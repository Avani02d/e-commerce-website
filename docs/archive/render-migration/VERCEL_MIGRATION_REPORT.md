# Shopwise+ — Vercel Migration Report

**Migration Date:** 2026-12-26  
**Status:** Production Live & Verified (Render preserved as rollback pending explicit decommissioning approval)

---

## 1. Deployment Summary

| Property | Value |
|---|---|
| **New Live Production URL** | https://shopwise-plus.vercel.app |
| **Deployment Preview Alias** | `shopwise-plus-5n4ldo0f3-avani-d-poojarys-projects.vercel.app` |
| **GitHub Repository** | https://github.com/Avani02d/e-commerce-website |
| **Production Branch / Merge Commit** | `main` (`c823990`, PR #2 from `feature/vercel-migration` @ `b776247`) |
| **Preserved Release Tag** | `v2.0.0` (`bf1b9aa`, unchanged) |
| **Vercel Project / Plan** | `shopwise-plus` — **Hobby (`$0/month`)** |
| **Region** | `bom1` (Mumbai, India — co-located with Atlas Mumbai) |
| **Frontend Hosting** | React 19 + Vite 8 static build (`client/dist`) on Vercel Edge CDN |
| **Backend Hosting** | Express 5 via `api/index.js` Vercel Node.js Function (`maxDuration: 30`, `pdfkit` data bundled) |
| **Database** | Existing MongoDB Atlas M0 (`ShopwiseCluster`, DB `shopwise-prod`, user `shopwise_app`) — **unchanged, zero data loss** |
| **Monthly Hosting Cost** | **`$0/month`** (Vercel Hobby + MongoDB Atlas M0 Free) |

---

## 2. Serverless Architecture & Key Changes

- **Single-Project Architecture (Option A):** Same-origin `/api/*` routing via `vercel.json` rewrites (`api` routes before SPA catch-all). Express static serving (`express.static(distDir)`) is skipped when `VERCEL=1` so the global Edge CDN serves static files directly and unknown `/api/*` paths always return JSON `404`.
- **MongoDB Connection Reuse (`server/config/db.js`):** Caches active Mongoose connection and in-flight connection promise on `globalThis.__shopwiseMongoose`, clears failed promises for automatic recovery, tunes pooling (`maxPoolSize: 5`, `minPoolSize: 0`, `maxIdleTimeMS: 30000`, `socketTimeoutMS: 45000`, `serverSelectionTimeoutMS: 5000`), disables `autoIndex` in serverless prod, and guards all 10 existing models against `OverwriteModelError`.
- **Background Tasks & Cron:**
  - Fixed `reservationService.js` to include `"razorpay_test"` in `releaseExpiredOrders()`.
  - Added throttled opportunistic reconciliation (`reconcileExpiredOrdersIfDue()`) on order/payment requests and moved webhook reconciliation after HMAC signature verification.
  - Awaited notification enqueues safely under serverless mode so DB writes are not frozen after `res.json()`.
  - Added fail-closed `CRON_SECRET`-protected `GET/POST /api/internal/maintenance/sweep` (`401` verified live without auth) scheduled via daily Vercel Hobby cron (`0 3 * * *`).
- **Distributed MongoDB Rate Limiting:** Added `RateLimitCounter` (TTL auto-expiry) and `MongoRateLimitStore` using atomic `findOneAndUpdate` counters shared across concurrent serverless instances, with automatic in-memory fallback during DB outages. Verified live via `Ratelimit: "300-in-15min"; r=291`.

---

## 3. Verification Summary (`145 / 145` Checks Passed)

| Layer | Suite | Result |
|---|---|---|
| **Static Checks** | `npm run check` (Vite build + `node --check` + `vercel.json`) | **PASS** |
| **Client & DB Outage** | `npm test` | **8 / 8 PASS** (`3` outage + `5` client) |
| **Server Integration** | `npm run test:server` (6 suites incl. `vercel-serverless.test.js`) | **55 / 55 PASS** |
| **Isolated Browser E2E** | `npm run test:e2e:all` (5 suites, temp DBs) | **65 / 65 PASS** (`18 + 9 + 12 + 13 + 13`, `exit=0`) |
| **Live Production QA** | Non-destructive Playwright QA on `https://shopwise-plus.vercel.app` | **17 / 17 PASS** (`0` console, `0` page, `0` unexpected failed requests) |
| **Dependency Security** | `npm audit --omit=dev --audit-level=high` (root, client, server) | **`0` vulnerabilities** |
| **Secret Scan** | `git grep` on migration & config files | **Clean (`0` leaked secrets)** |

*(Full live QA details: [VERCEL_QA_REPORT.md](../v2.1/VERCEL_QA_REPORT.md).)*

---

## 4. Performance Comparison: Render Free vs. Vercel Hobby

| Page | Render Perf *(Historical Warm)* | Vercel Perf *(Live)* | Δ | Vercel A11y / BP / SEO | Vercel FCP / LCP | Vercel CLS | Vercel Root TTFB |
|---|---:|---:|---:|---|---|---:|---:|
| **Homepage Desktop** | `99` | **`100`** | **+1** | **`100 / 100 / 100`** | `0.6 s / 0.6 s` | `0.002` | **`30 ms`** |
| **Homepage Mobile** | `94` | **`99`** | **+5** | **`100 / 100 / 100`** | `1.7 s / 1.7 s` | `0.005` | **`30 ms`** |
| **Product Catalog Mobile** | `98` | **`99`** | **+1** | **`100 / 100 / 100`** | `1.7 s / 1.7 s` | **`0`** | **`30 ms`** |
| **Product Details Mobile** | `92` | **`93`** | **+1** | **`100 / 100 / 100`** | `1.7 s / 2.7 s` | `0.099` | **`30 ms`** |

- **API Latency:** Live Vercel `bom1` `/api/health` returned in `158–263 ms` (`/api/products`: `155 ms`, `/api/recommendations`: `152 ms`), versus Render Free's `16.6 s` cold-start wakeup measured pre-migration.
- **Honest Caveat:** Vercel serverless functions can still experience occasional cold starts (first invocation after idle), though warm edge-to-`bom1` requests and static CDN assets are substantially faster than sleeping Render Free instances.

---

## 5. Production Screenshots & PWA Status

- **12 real Vercel production screenshots** captured in `docs/screenshots/vercel/production/` (`01-home-light.png` through `12-mobile-home.png`).
- Historical Render screenshots preserved separately in `docs/screenshots/v2/production/`.
- **PWA Origin Change:** Service worker active on `https://shopwise-plus.vercel.app` (`8` static assets cached, `0` private route leaks, `Cache-Control: no-cache, no-store, must-revalidate` on `/sw.js`). Users who installed the PWA from Render must uninstall and reinstall from Vercel.

---

## 6. Classification of Every Migration Item

| Item | Status |
|---|---|
| Single Vercel Project (`client/dist` + `api/index.js` + `bom1`) | **Completed and verified** |
| Existing MongoDB Atlas `shopwise-prod` retained intact | **Completed and verified** |
| Serverless MongoDB connection caching & model reuse guards | **Completed and verified** |
| Atomic MongoDB-backed shared rate limiting (`RateLimitCounter`) | **Completed and verified** |
| `razorpay_test` expiry fix + throttled reconciliation + `CRON_SECRET` endpoint | **Completed and verified** |
| Live production QA (`17/17`), Lighthouse (`99–100`), & 12 screenshots | **Completed and verified** |
| Security headers (CSP, HSTS, `nosniff`, `SAMEORIGIN`, `no-referrer`, `401`/`503`/`404`) | **Completed and verified** |
| `npm audit --omit=dev` (root, client, server) | **Completed and verified (`0` vulns)** |
| Restrict `MONGO_URI` in Vercel Dashboard to `Production` only (uncheck `Preview`) | **Recommended user follow-up** |
| Optional providers (Razorpay, Google OAuth, Resend, Cloudinary, OpenAI) | **Intentionally disabled** |
| Real-money payments (`ALLOW_LIVE_PAYMENTS=false`) | **Intentionally disabled** |
| Render service (`https://shopwise-q9d2.onrender.com`) | **Preserved as rollback — awaiting explicit user approval to suspend/delete** |
| GitHub repo homepage URL / topics & `v2.1.0` tag/release | **Pending user approval / manual GitHub UI (`gh` CLI not installed)** |
| Local Docker verification | **Blocked locally (Docker Desktop daemon stopped)** |
