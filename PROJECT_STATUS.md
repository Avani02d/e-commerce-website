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

## Live Deployment (`v1.0.0`)

- **Public URL:** https://shopwise-q9d2.onrender.com (Render Free Web Service + MongoDB Atlas M0 `shopwise-prod`)
- **Live Lighthouse (warm instance):** Performance `97`, Accessibility `100`, Best Practices `100`, SEO `100`
- **Payments:** `PAYMENT_MODE=disabled`, `VITE_ENABLE_PAYMENTS=false`, `ALLOW_LIVE_PAYMENTS=false`
- **AI Assistant:** Catalog-aware demo fallback active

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
