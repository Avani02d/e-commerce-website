# Shopwise+ Project Status

**Latest Released & Live Production Version:** **`v2.1.0`** (tag `v2.1.0`, commit `f8569b2` on `main`)  
**Live Production URL:** https://shopwise-plus.vercel.app (Vercel Hobby `bom1` Mumbai + MongoDB Atlas M0 `shopwise-prod`)  
**In-Review Branch Work (Not Yet Merged or Tagged):** `v3.0` frontend redesign & repository organization (`chore/professional-repository-restructure`, branched from `feature/premium-frontend-redesign` @ `1fcc09e`)

---

## Live Production (`v2.1.0` — Vercel Hobby `bom1`)

- **Architecture:** Single-project Vercel deployment (`client/dist` via Edge CDN + Express 5 via `api/index.js` serverless function)
- **Database:** MongoDB Atlas M0 (`shopwise-prod`, 6 enriched products, global cached connection pooling + recovery, model reuse guards)
- **Distributed Rate Limiting:** Atomic TTL-backed MongoDB counter store (`RateLimitCounter` + `MongoRateLimitStore`) with DB-outage in-memory fallback
- **Maintenance Sweeps:** Fail-closed `CRON_SECRET`-protected `GET/POST /api/internal/maintenance/sweep` (`0 3 * * *`) + throttled request-triggered reconciliation (`reconcileExpiredOrdersIfDue()`)
- **Live QA (`v2.1.0`):** **17 / 17 PASS** (`0` console/page/unexpected network errors, `0px` overflow at `375`/`768`/`1366`/`1920`)
- **Live Lighthouse (`v2.1.0` Vercel):**
  - Homepage Desktop: **`100 / 100 / 100 / 100`** (`30 ms` root TTFB)
  - Homepage Mobile: **`99 / 100 / 100 / 100`** (`LCP 1.7 s`)
  - Product Catalog Mobile: **`99 / 100 / 100 / 100`** (`CLS 0`)
  - Product Details Mobile: **`93 / 100 / 100 / 100`** (`LCP 2.7 s`)
- **Total Verified `v2.1.0` Checks:** **145 / 145** (`63` automated incl. `7` serverless tests + `65` isolated E2E + `17` live QA)
- **Dependencies:** `0` high/critical production vulnerabilities across root, `client`, and `server`
- **Public Demo Safety:** `PAYMENT_MODE=disabled`, `VITE_ENABLE_PAYMENTS=false`, `ALLOW_LIVE_PAYMENTS=false`, `EMAIL_MODE=disabled`, `IMAGE_STORAGE_MODE=disabled`, `GOOGLE_CLIENT_ID` unset, AI catalog-aware demo fallback active
- **Legacy Rollback Host:** `render.yaml` retained as legacy config; Render Free service (`https://shopwise-q9d2.onrender.com`) retained as standby rollback pending user decommissioning confirmation

## Preview Branch Work (Not Yet Merged to `main`)

- Editorial light/dark design system (`Plus Jakarta Sans` + `Playfair Display`), `13` bundled WebP studio product images (`490.5 KB` total), Quick View modal, slide-over Cart Drawer, fullscreen product gallery Lightbox, unified collapsible `AdminSidebar`, and improved AI assistant panel
- Professional repository restructuring (`docs/` hierarchy, grouped `client/src/components/`, community templates, redesigned `README.md`, banner, and social preview)
- See [QA_REPORT.md](../testing/QA_REPORT.md) and [REPOSITORY_RESTRUCTURE_REPORT.md](REPOSITORY_RESTRUCTURE_REPORT.md) for current verification metrics

## Disabled / Optional External Integrations

| Integration | Mode / Env Var | Status |
|---|---|---|
| Online Payments (Razorpay) | `PAYMENT_MODE=disabled` | Disabled in public demo; mock & `razorpay_test` paths verified locally |
| Email Delivery (Resend) | `EMAIL_MODE=disabled` | Disabled in public demo; outbox preview mode verified locally |
| Cloud Image Storage (Cloudinary) | `IMAGE_STORAGE_MODE=disabled` | Disabled in public demo; local upload validation verified locally |
| Google OAuth / OIDC | `GOOGLE_CLIENT_ID` unset | Graceful fallback; RS256 JWKS verification tested with mocked tokens |
| OpenAI Live Responses | `OPENAI_API_KEY` unset | Catalog-aware deterministic demo fallback active |
| Docker Desktop | Local daemon | `Dockerfile` / `docker-compose.yml` configured; local build check pending running daemon |

## Core Verification Commands

- `npm run check` — Vite production build + server/API syntax checks
- `npm test` — Database outage (`HTTP 503`) + client security checks
- `npm run test:server` — Backend integration & serverless regression suites
- `npm run test:e2e:all` — All 5 isolated Playwright E2E suites using root `playwright-core`
- `npm run audit:lighthouse` — Reproducible Lighthouse audit script
