# Shopwise+ v2.0 — Sprint 4 Report: Final Integrations, PWA, Security & Release Preparation

**Branch:** `feature/shopwise-v2` (NOT merged into `main`, NOT deployed to production, `v2.0.0` tag NOT created)  
**Stable Production:** `v1.0.0` live at https://shopwise-q9d2.onrender.com (HTTP `200 OK`, MongoDB Atlas connected, untouched)  
**Database:** Local isolated test DBs (`shopwise_test_*`, `shopwise_e2e_*`, `shopwise_lh_*`); production Atlas `shopwise-prod` untouched.

---

## Verification Matrix

| Check | Result | Exit Code |
|---|---|---|
| `npm run check` (code-split Vite build + 29 server modules) | PASS (`index.js` `304.97 kB` / `93.44 kB` gzip — **−53.44 kB / −14.9%** vs Sprint 3; 10 lazy route chunks) | `0` |
| `npm test` (DB outage HTTP 503 + client checks) | **8 / 8 PASS** | `0` |
| `npm run test:server` (v1 + Sprints 1–4) | **48 / 48 PASS** (56 / 56 total automated tests) | `0` |
| `node e2e/run-isolated.mjs e2e/shopwise.e2e.mjs` | **18 / 18 PASS** (`0` console/page/network errors) | `0` |
| `node e2e/run-isolated.mjs e2e/sprint1.e2e.mjs` | **9 / 9 PASS** (`0` console/page/network errors) | `0` |
| `node e2e/run-isolated.mjs e2e/sprint2.e2e.mjs` | **12 / 12 PASS** (`0` page errors, `0` unexpected failed requests; 1 intentional `404` invalid coupon) | `0` |
| `node e2e/run-isolated.mjs e2e/sprint3.e2e.mjs` | **13 / 13 PASS** (`0` console/page/network errors) | `0` |
| `node e2e/run-isolated.mjs e2e/sprint4.e2e.mjs` | **13 / 13 PASS** (`0` console/page/network errors after fixing `offline.html` inline handler CSP issue!) | `0` |
| Total passing checks | **121 / 121** (56 automated + 65 browser E2E) | `0` |
| `npm audit --omit=dev` (root, `client`, `server`) & root full | **0 vulnerabilities** | `0` |
| Secret scan (`git grep`) | **Clean** (`0` leaked secrets) | `0` |
| Live v1.0.0 `/api/health` | **HTTP 200 OK**, HSTS/CSP/`nosniff`/`SAMEORIGIN` active | `0` |

## Fresh v2.0 Local Production-Build Lighthouse Results

Run reproducibly via `npm run audit:lighthouse` ([e2e/lighthouse.mjs](../../../e2e/lighthouse.mjs)):

| Page | Preset | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | SI |
|---|---|---|---|---|---|---|---|---|---|---|
| Home (`/`) | Mobile | **100** | **100** | **100** | **100** | 1.5 s | 1.5 s | 10 ms | 0.005 | 1.5 s |
| Home (`/`) | Desktop | **100** | **100** | **100** | **100** | 0.5 s | 0.5 s | 0 ms | 0.001 | 0.5 s |
| Products (`/products`) | Mobile | **100** | **100** | **100** | **100** | 1.5 s | 1.5 s | 10 ms | 0.002 | 1.5 s |
| Product Detail (`/products/:id`) | Mobile | **86** | **100** | **100** | **100** | 1.5 s | 3.8 s | 10 ms | 0.099 | 1.5 s |

*Before → After optimization:*
- **Home mobile:** Perf `99` → **`100`** (`FCP/LCP` `1.8 s` → `1.5 s`) via preconnected Google Fonts `<link>` (removing render-blocking CSS `@import`).
- **Products mobile:** Perf `95` → **`100`**, A11y `98` → **`100`**, CLS `0.122` → **`0.002`** (**61× reduction**) via skeleton product grid, un-nested wishlist `<button>`, and semantic `<h2 className="sr-only">`.
- **Product Detail mobile:** Perf `84` → **`86`**, FCP `1.8 s` → **`1.5 s`**, LCP `4.3 s` → **`3.8 s`**, CLS `0.106` → **`0.099`** via eager route bundling + detail skeleton. Remaining LCP reflects cold slow-4G SPA fetch waterfall (`index.html` → `index.js` → `GET /api/products/:id`).

## Integration & Infrastructure Status

| Area | Status | Notes |
|---|---|---|
| Reproducible testing (`playwright-core`, `lighthouse`) | Completed and verified | Declared in root `devDependencies`; zero scratch-dir dependency; CI updated to run `npm run test:e2e:all`. |
| Installable PWA (`manifest.webmanifest`, `sw.js`, `offline.html`, PNG icons, `PwaManager.jsx`) | Completed and verified | Strict cache exclusions for `/api/`, `/admin`, `/orders`, `/reset-password`, `/checkout`, `token=`, and non-GET requests. CSP-clean `offline.html`. |
| Razorpay `test` mode (`PAYMENT_MODE=test`) | Implemented and verified via unit tests; Pending external credentials | Rejects `rzp_live_*` unconditionally; stores `paymentMethod: "razorpay_test"` separated from live captured revenue in analytics. Awaits `rzp_test_*` keys. |
| Google OAuth / OIDC | Hardened (JWKS rotation retry + `azp` check); Pending external credentials | Unit-tested with mocked verifier. Live round-trip awaits `GOOGLE_CLIENT_ID`. |
| Email Outbox (Resend REST) & Password Reset | Hardened (atomic claiming, stale recovery, JWT invalidation via `passwordChangedAt`); Pending external credentials | Verified in `disabled` and `preview` modes. Live email awaits `EMAIL_MODE=live`, `EMAIL_API_KEY`, `EMAIL_FROM`. |
| Cloudinary Product Images | Hardened (pure-JS dimension/pixel bomb guard + strict `public_id` namespace delete guard); Pending external credentials | Local dev verified. Live uploads await `IMAGE_STORAGE_MODE=cloudinary` + keys. Production automatically enforces `disabled` if `local`. |
| OpenAI Integration | Preserved free catalog-aware fallback; Pending approval/credentials | No paid API calls made. |
| Docker Verification | Blocked locally | Docker Desktop daemon is stopped (`docker_engine` unavailable). Non-blocking for Render native Node.js deployment. |
| Final Release Merge & Deploy | Pending approval | Do NOT merge into `main` or deploy v2.0 until explicitly approved. |

## Screenshots (`docs/screenshots/v2/final/`, local dev build — NOT production)

- `01-home-light.png`, `02-home-dark.png`, `03-semantic-search.png`, `04-compare.png`, `05-ai-assistant.png`, `06-login-oauth.png`, `07-profile.png`, `08-admin-analytics.png`, `09-mobile-home.png`, `10-mobile-admin-analytics.png`.
