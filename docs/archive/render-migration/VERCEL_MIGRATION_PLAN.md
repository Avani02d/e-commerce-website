# Shopwise+ — Vercel Migration Plan

## 1. Migration Overview

| Field | Value |
|---|---|
| **Application** | Shopwise+ `v2.0.0` (React 19 + Vite 8 + Express 5 + MongoDB Atlas M0) |
| **Source Hosting** | Render Free Web Service (`https://shopwise-q9d2.onrender.com`, commit `4a40b59`, tag `v2.0.0` at `bf1b9aa`) |
| **Target Hosting** | Vercel Hobby (single project, `$0/month`) |
| **Database** | Existing MongoDB Atlas M0 (`ShopwiseCluster`, DB `shopwise-prod`, user `shopwise_app`) — **retained unchanged** |
| **Migration Branch** | `feature/vercel-migration` |
| **Framework Rewrite** | None (keep React 19/Vite 8 and Express 5) |
| **Decommissioning Policy** | Keep Render live as rollback until Vercel production QA passes and explicit user approval is given |

## 2. Pre-Migration Baseline Check (2026-12-26)

- **Render `/api/health`:** `HTTP 200 OK`, `{"ok":true,"service":"ecommerce-api","uptime":10,"database":"connected"}` (cold wakeup `16.6s`).
- **Release Tag:** `v2.0.0` verified at commit `bf1b9aa` (preserved unchanged).
- **Local Tooling:** Node `v24.15.0`, npm `11.12.1`, local MongoDB `127.0.0.1:27017` reachable. `vercel` CLI not installed globally (use `npx vercel`).
- **Codebase Audit:**
  - `server/app.js` is already decoupled from `server/server.js` — clean foundation for serverless export.
  - `client/src/services/api.js` already defaults to same-origin `${window.location.origin}/api` (zero hardcoded `onrender.com` references in `client/`, `server/`, or `e2e/`).
  - `client/public/sw.js` and `manifest.webmanifest` are origin-relative and contain zero Render URLs.
  - `server/services/invoiceService.js` uses `PDFDocument` in memory (no disk writes); `server/node_modules/pdfkit/js/data/` contains font/ICC assets that must be traced or included via `functions.includeFiles`.
  - `server/services/imageStorageService.js` already forces `local` mode to `disabled` in production and supports stateless Cloudinary REST uploads.

## 3. Architecture Evaluation & Decision

### Option A (Selected): Single Vercel Project
- **Frontend:** Vite static build (`client/dist`) served directly from Vercel's global Edge CDN.
- **Backend:** Express 5 app wrapped by `api/index.js` (`api/package.json` with `"type": "module"`) deployed as a single Node.js Vercel Function.
- **Routing:** `vercel.json` rewrites `/api/(.*)` to `/api/index.js` (before SPA fallback) and non-file frontend paths to `/index.html`.
- **Region:** Pinned to `bom1` (Mumbai, India) — single region allowed on Hobby plan, co-located with MongoDB Atlas Mumbai cluster for low DB round-trip latency.
- **Advantages:** Same-origin `/api/*` requests (zero CORS preflight overhead, clean cookies/security headers), single deployment pipeline, single preview URL per PR, simpler env var management.

### Option B (Not Selected): Separate Frontend & Backend Vercel Projects
- Adds cross-origin CORS complexity, two deployment pipelines, and separate preview URL coordination without meaningful benefit for this monorepo size.

## 4. Serverless Compatibility Gaps & Remediations

| Area | Current Implementation | Serverless Gap | Fix |
|---|---|---|---|
| **Express Entry** | `server/server.js` calls `app.listen()` and serves `client/dist` | Serverless expects exported handler; CDN serves `client/dist` | Add `api/index.js` + `api/package.json` caching env validation, DB connection, and `createApp({ serveClientDist: false })`; skip `express.static(distDir)` when `VERCEL` env var is set |
| **MongoDB Connection** | `connectDB()` calls `mongoose.connect()` once with no promise caching | Cold/concurrent invocations can open duplicate pools or fail permanently | Cache `globalThis.__shopwiseMongoose` (`conn` + `promise`), tune pool (`maxPoolSize: 5`, `minPoolSize: 0`, `maxIdleTimeMS: 30000`, `socketTimeoutMS: 45000`, `serverSelectionTimeoutMS: 5000`), disable `autoIndex` in serverless prod |
| **Mongoose Models** | Direct `mongoose.model("X", schema)` | Potential `OverwriteModelError` on module reload/HMR | Guard all 11 models with `mongoose.models.X || mongoose.model("X", schema)` |
| **Reservation Sweeper** | `setInterval()` every 5 min in `server/server.js`; missing `razorpay_test` | Intervals do not reliably run on serverless; `razorpay_test` orders skipped | Add `"razorpay_test"` to `releaseExpiredOrders()`, trigger opportunistically on order/payment requests (throttled), expose `CRON_SECRET`-protected `/api/internal/maintenance/sweep`, and schedule daily Hobby cron `0 3 * * *` |
| **Email Outbox** | Fire-and-forget `.then()` calls after `res.json()` + startup sweep | Unawaited promises can freeze/abort when function finishes response | Bound/await `enqueueNotification()` safely on serverless (never fails caller request); process retries in `/api/internal/maintenance/sweep` |
| **Rate Limiting** | In-memory `express-rate-limit` default store | Independent per-instance memory weakens limits across concurrent instances | Add MongoDB-backed atomic `MongoRateLimitStore` (`RateLimitCounter` model with TTL index), with automatic in-memory fallback when DB is disconnected |
| **Client IP / Proxy** | `app.set("trust proxy", 1)` | Must ensure Vercel edge IP headers aren't spoofable | Keep `trust proxy: 1` (Vercel sets rightmost/edge-sanitized `x-forwarded-for`; verify `x-vercel-forwarded-for` / `x-real-ip` in Express keyGenerator carefully) |
| **PDFKit Assets** | `pdfkit` reads `.afm`/`.icc` data files at runtime | Vercel file tracer may omit dynamic data files | Add `functions["api/index.js"].includeFiles` for `server/node_modules/pdfkit/js/data/**` |
| **Cron Frequency** | Legacy 5-minute interval | Vercel Hobby **rejects** crons more frequent than once/day | Use `"0 3 * * *"` (daily UTC) + request-triggered expiry validation/reconciliation |
| **Image Uploads** | `express.raw()` up to `2.5 MB` | Vercel Function payload limit is `4.5 MB`; no persistent disk | `MAX_IMAGE_BYTES = 2 MB` fits within `4.5 MB`; keep `IMAGE_STORAGE_MODE=disabled` in prod until Cloudinary configured |

## 5. Security Considerations (Including Atlas Network Access)

1. **MongoDB Atlas Network Access (Requires User Approval):** Vercel Hobby does **not** provide static outbound IP addresses. Connecting from Vercel Functions to Atlas requires either:
   - Adding `0.0.0.0/0` temporarily/explicitly in Atlas Network Access (relying on TLS + strong random password + `readWrite` scoped strictly to `shopwise-prod`), **or**
   - Upgrading to a plan with Static IPs (paid — out of scope for free-tier target).
   - **Action:** Pause and request explicit user approval before modifying Atlas Network Access. Do not weaken authentication or TLS.
2. **Dual-Deployment Risk During Transition:** While Render remains live as rollback, **avoid running active background jobs on both** for the same DB. Both `PAYMENT_MODE=disabled` and `EMAIL_MODE=disabled` are safe; `releaseExpiredOrders()` and `processPendingNotifications()` are atomic (`findOneAndUpdate`) and idempotent.
3. **Cron Endpoint Protection:** `/api/internal/maintenance/sweep` fails closed (`503`) if `CRON_SECRET` is missing, verifies `Authorization: Bearer <CRON_SECRET>` using `crypto.timingSafeEqual`, and rejects unauthorized callers with `401`.
4. **Preview Isolation:** Never connect untrusted preview deployments to `shopwise-prod`. Configure Vercel Preview env vars with a separate database (e.g., staging/dev DB or empty `MONGO_URI` returning clean `503`).
5. **Credential Hygiene:** Confirm the active `shopwise_app` password is a rotated secret not previously shared in chat. Never expose backend secrets via `VITE_*`.

## 6. Migration Steps

1. Refactor Mongoose models for safe reuse and enhance `server/config/db.js` for cached serverless connection pooling.
2. Fix `reservationService.js` (`razorpay_test` expiry), add throttled opportunistic reconciliation helper, and create `CRON_SECRET`-protected internal maintenance route.
3. Implement `RateLimitCounter` model and `MongoRateLimitStore` for atomic shared rate limiting across serverless instances.
4. Safely await notification enqueues in serverless mode so background DB writes are not truncated after HTTP response.
5. Update `server/app.js` (skip static dist when `process.env.VERCEL` is set, wire Mongo rate-limit store, wire `/api/internal/maintenance/sweep`, preserve `trust proxy`, raw webhook body, CSP/HSTS, JSON 404/error handlers).
6. Add `api/package.json`, `api/index.js`, `vercel.json`, and `.vercelignore`.
7. Add serverless unit/integration tests (`server/tests/vercel-serverless.test.js`) and run full check/test/E2E/Lighthouse verification locally.
8. Connect GitHub repository to Vercel (Hobby plan, project `shopwise-plus`), deploy preview, verify logs & endpoints, then open PR to `main`, merge, deploy production, run non-destructive live QA + Lighthouse + screenshots.
9. Update all documentation and await explicit user approval before suspending/deleting Render.

## 7. Rollback Strategy

- **Immediate Rollback:** Render service `https://shopwise-q9d2.onrender.com` remains running and connected to `shopwise-prod` with zero destructive schema changes (the new `RateLimitCounter` collection is strictly additive with automatic TTL expiry).
- **Git Rollback:** Existing tag `v2.0.0` (`bf1b9aa`) and `main` branch remain intact until migration PR is explicitly reviewed and merged.
- **DNS/User Rollback:** Any user bookmarked on Render can continue accessing it until Render is formally retired. PWA users on Render should uninstall and reinstall from the new Vercel origin once cutover completes.
