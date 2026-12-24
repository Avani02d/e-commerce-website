# Shopwise+ v2.0 — Sprint 3 Report: Business Management & Admin Intelligence

**Branch:** `feature/shopwise-v2` (production `main`, tag `v1.0.0`, live https://shopwise-q9d2.onrender.com, and Atlas `shopwise-prod` remain untouched)  
**Environment:** Local development (`mongodb://127.0.0.1:27017/shopwise`), Node `v24.15.0`, Vite `v8.4.5`  
**Screenshots:** Local dev screenshots only in `docs/screenshots/v2/sprint3/` (NOT live production screenshots)

---

## Feature Verification Status

| Feature | Status | Notes |
|---|---|---|
| Isolated E2E Runner (resolves HTTP 429) | Completed and verified | `e2e/run-isolated.mjs` creates a temporary `shopwise_e2e_*` DB, programmatic `rateLimitOverrides`, serves `client/dist`, and drops the temp DB on exit. Production rate limits unchanged. |
| Advanced Admin Analytics Dashboard | Completed and verified | Real MongoDB aggregations, integer-paise financial separation (captured Razorpay vs. simulated COD vs. mock vs. pending online vs. cancelled vs. refund-pending), date range filters (`today`, `7d`, `30d`, `90d`, `custom`), pure SVG/CSS responsive charts, CSV export with formula-injection neutralization. |
| Downloadable PDF Order Documents | Completed and verified | In-memory/streaming `pdfkit` (`INR` prefix for clean font rendering), owner/admin authorization (`404` cross-user), `Cache-Control: no-store`, immutable snapshot pricing, explicit `Demonstration Order Summary` disclaimer for COD/mock orders. |
| Email Notification Outbox & Password Reset | Completed and verified (`disabled`/`preview`); Pending external credentials (`live`) | `Notification.js` durable outbox with unique `idempotencyKey`, bounded retries, admin preview/retry UI, SHA-256 hashed single-use 30-min password reset tokens, anti-enumeration responses, redacted reset links in outbox previews. Live Resend REST adapter awaits `EMAIL_MODE=live`, `EMAIL_API_KEY`, `EMAIL_FROM`. |
| Secure Product Image Management | Completed and verified (`local`); Pending external credentials (`cloudinary`) | Magic-byte validation (JPEG/PNG/WebP only), SVG/XML/HTML/executable rejection, 2 MB cap, random UUID filenames, path-traversal prevention, multi-image gallery, primary toggle, safe deletion. Local static serving strictly disabled when `NODE_ENV=production`. Live Cloudinary REST adapter awaits `IMAGE_STORAGE_MODE=cloudinary` + keys. |
| Google OAuth / OIDC (from Sprint 2) | Implemented, unit-tested with mocked verifier; Pending external credentials | Backend RS256 JWKS verification, no email auto-linking (`409`), safe authenticated linking. Awaits `GOOGLE_CLIENT_ID`. |
| Live OpenAI & Razorpay Test Mode | Pending external credentials | Kept on deterministic free demo fallback / `PAYMENT_MODE=disabled` with `ALLOW_LIVE_PAYMENTS=false`. |
| Docker Verification | Blocked locally | Docker Desktop daemon is stopped (`dockerDesktopLinuxEngine` unavailable). Non-blocking for Render native Node.js deployment. |

---

## Automated & Browser Verification Results

All commands exited with code **`0`**:

- `npm run check`: **PASS** (`vite v8.4.5` production build: `dist/assets/index-BG_aj8Zt.js` `358.41 kB` / `103.91 kB` gzip; `dist/assets/index-BVIw7snu.css` `28.43 kB` / `5.87 kB` gzip; 29 server modules syntax-checked).
- `npm test`: **8 / 8 PASS** (3 DB outage HTTP 503 tests + 5 client API/security tests).
- `npm run test:server`: **41 / 41 PASS** across `api.test.js`, `v2-sprint1.test.js`, `v2-sprint2.test.js`, `v2-sprint3.test.js`. Total automated tests: **49 / 49 PASS**.
- `node e2e/run-isolated.mjs e2e/shopwise.e2e.mjs`: **18 / 18 PASS** (`0` console errors, `0` page errors, `0` failed requests, `exit=0`).
- `node e2e/run-isolated.mjs e2e/sprint1.e2e.mjs`: **9 / 9 PASS** (`0` console errors, `0` page errors, `0` failed requests, `exit=0`).
- `node e2e/run-isolated.mjs e2e/sprint2.e2e.mjs`: **12 / 12 PASS** (`0` page errors, `0` unexpected failed requests, `exit=0`; 1 intentional invalid-coupon `404` console message).
- `node e2e/run-isolated.mjs e2e/sprint3.e2e.mjs`: **13 / 13 PASS** (`0` console errors, `0` page errors, `0` failed requests, `0px` horizontal overflow at `375`, `768`, `1366`, `1920`, `exit=0`).
- `npm audit --omit=dev` (root, `client`, `server`): **0 vulnerabilities**.
- Secret scan (`git grep`): **0 leaked secrets** (only intentional `"rzp_live_placeholder"` test string in `server/tests/api.test.js`).

> **Note on Lighthouse:** Production v1.0.0 warm Lighthouse remains verified at `97 / 100 / 100 / 100`. A fresh local Sprint 3 Lighthouse run was not executed in this turn to keep the scratch `playwright-core` install intact for reproducible E2E verification; Sprint 3 added zero heavy chart/UI runtime dependencies (pure SVG/CSS charts).

---

## Additive Schema & Index Changes

All v2 Sprint 3 database additions are additive and backward-compatible with `v1.0.0`:
- `Product.images`: optional subdocument array `[{ url, alt, assetId, isPrimary }]` (`Product.image` stays synced with the primary image).
- `Notification` collection: durable email outbox with unique sparse `idempotencyKey` and indexes on `{ status, attempts, createdAt }`, `{ type, createdAt }`, `{ createdAt }`.
- `PasswordResetToken` collection: SHA-256 `tokenHash` (unique), `user`, `expiresAt` with MongoDB TTL index (`expireAfterSeconds: 3600`).

---

## Local Screenshots (Dev Build — NOT Production)

- `docs/screenshots/v2/sprint3/01-order-details-pdf.png`
- `docs/screenshots/v2/sprint3/02-admin-analytics-light.png`
- `docs/screenshots/v2/sprint3/03-admin-analytics-dark.png`
- `docs/screenshots/v2/sprint3/04-admin-notifications.png`
- `docs/screenshots/v2/sprint3/05-admin-image-upload.png`
- `docs/screenshots/v2/sprint3/06-product-gallery.png`
- `docs/screenshots/v2/sprint3/07-mobile-analytics.png`

---

## External Credential Setup (Opt-In for Sprint 4)

- **Email (Resend free tier):** Set `EMAIL_MODE=live`, `EMAIL_PROVIDER=resend`, `EMAIL_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`. Keep `EMAIL_MODE=disabled` until verified.
- **Image Storage (Cloudinary free tier):** Set `IMAGE_STORAGE_MODE=cloudinary`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Do NOT use `local` in production (Render disks are ephemeral; code automatically enforces `disabled` when `NODE_ENV=production`).
- **Google OAuth:** Set `GOOGLE_CLIENT_ID` on server and configure authorized origins in Google Cloud Console.
- **Razorpay Test Mode:** Set `PAYMENT_MODE=live` with `rzp_test_*` keys and `ALLOW_LIVE_PAYMENTS=false`.
