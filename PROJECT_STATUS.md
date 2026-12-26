# Shopwise+ Project Status

## Implemented & Verified

- React/Vite storefront with responsive styling, dark/light themes, search, category filters, and sorting
- Product detail pages, local wishlist, and stock-aware cart with server sync & rollback on errors
- MongoDB models for users, products, carts, and orders (with structured payment metadata & idempotent webhook tracking)
- JWT authentication (HS256), DB-backed admin role re-validation, and outage-tolerant session checking
- Order-first checkout with authoritative server pricing, duplicate item aggregation, and atomic stock reservation
- Order history, status filtering, tracking timeline, cancellation with `refund_pending` tracking, and inventory restocking
- Hardened Razorpay payment layer: server-side paise amount calculation, ownership validation, timing-safe signature verification, idempotency, replay protection, and raw-body HMAC webhook endpoint
- Explicit `PAYMENT_MODE=mock|live` validation (mock mode strictly blocked in production)
- Hardened Express 5 security: Helmet CSP tuned for Razorpay, strict CORS, NoSQL/prototype sanitizer, route-specific rate limiting, mass-assignment whitelisting, safe error logging, and HTTP 503 outage protection
- Catalog-aware AI shopping assistant with safe demo fallback and input/timeout guards
- Admin catalog CRUD, order summary metrics, search/filtering, order detail inspection, and status transitions
- Idempotent product seed script (`seedProducts.js`) and admin promotion script (`promoteAdmin.js`)
- Multi-stage non-root Dockerfile with health check, MongoDB Compose health check, hardened Render blueprint, and GitHub Actions CI with automated MongoDB-backed security regression tests
- Zero high/critical production dependency vulnerabilities across root, client, and server

## Live Deployment (Vercel Hobby — Migrated from Render)

- **Public URL:** https://shopwise-plus.vercel.app (Vercel Hobby `bom1` Mumbai + MongoDB Atlas M0 `shopwise-prod`, 6 enriched products live)
- **Rollback Host:** https://shopwise-q9d2.onrender.com (Render Free preserved pending explicit decommissioning approval)
- **Live Lighthouse (Vercel):** Home Mobile **`99/100/100/100`**, Home Desktop **`100/100/100/100`**, Products Mobile **`99/100/100/100`**, Product Detail Mobile **`93/100/100/100`** (`30 ms` root TTFB)
- **Live QA:** **17 / 17 PASS** (`0` console/page/unexpected network errors, `0px` overflow at `375`/`768`/`1366`/`1920`)
- **Total Verified Checks:** **145 / 145** (`63` automated incl. `7` serverless tests + `65` isolated E2E + `17` live QA)
- **Payments:** `PAYMENT_MODE=disabled`, `VITE_ENABLE_PAYMENTS=false`, `ALLOW_LIVE_PAYMENTS=false`
- **Email / Images / OAuth / AI:** `EMAIL_MODE=disabled`, `IMAGE_STORAGE_MODE=disabled`, `GOOGLE_CLIENT_ID` unset, AI catalog-aware demo fallback active

## Pending External Credentials / Manual Steps

1. Start Docker Desktop if you want to validate `docker build` / `docker compose` locally (local MongoDB 8.0.9 Windows service is already running and seeded).
2. Add `OPENAI_API_KEY` to `server/.env` (optional) to switch the AI assistant from demo mode to live OpenAI responses.
3. Add Razorpay test keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) before testing live gateway checkout.
4. Promote an account via `npm --prefix server run make:admin -- <email>` before accessing admin screens.
5. Supply production MongoDB Atlas URI and secret environment variables in Render before deploying.

## Verification

- `npm run check` — Code-split Vite production build (`304.97 kB` initial JS / `93.44 kB` gzip) + server syntax checks (29 modules)
- `npm test` — Database outage tests (HTTP 503) + client security/build checks (8/8 pass)
- `npm run test:server` — Full backend integration tests across v1 + v2 Sprints 1–4 (48/48 pass)
- `npm run test:e2e:all` — Reproducible Playwright E2E suites using root `playwright-core` devDependency & isolated temp DB (`shopwise` 18/18, `sprint1` 9/9, `sprint2` 12/12, `sprint3` 13/13, `sprint4` 13/13)
- `npm run audit:lighthouse` — Reproducible Lighthouse runner against local v2.0 production build (`Home mobile 100/100/100/100`, `Home desktop 100/100/100/100`, `Products mobile 100/100/100/100`, `Product detail mobile 86/100/100/100`)
