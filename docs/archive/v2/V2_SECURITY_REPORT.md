# Shopwise+ v2.0 Security Report

> Archived. Current: [Security overview](../../security/SECURITY_OVERVIEW.md).

## Controls Verified

### Authentication & Authorization
- HS256 JWT with explicit `{ algorithms: ["HS256"] }` verification and `7d` expiry.
- **Password reset invalidates existing JWTs** via `User.passwordChangedAt` compared against token `iat` in `authMiddleware.js`.
- DB-backed `adminOnly` middleware re-validates user role on every admin request (demoted admins lose access immediately).
- Google OAuth (`googleAuthService.js`): RS256 JWKS verification against Google's official certs with caching, single forced refresh on key rotation, `iss`, `aud`, `azp`, `exp`, `nbf`, `sub`, and `email_verified === true` validation. Never auto-links existing password accounts (`409`). Never assigns `admin` role.
- Password reset: `crypto.randomBytes(32)` token, SHA-256 hash stored, 30-min expiry + MongoDB TTL index, atomic single-use claim, generic anti-enumeration response, trusted `CLIENT_URL` base, redacted in admin outbox previews.
- Rate limits: API (`300/15m`), Auth (`20/15m`), Password Reset (`10/15m`), Orders (`20/15m`), Payments (`40/15m`), Webhook (`120/15m`), AI (`30/15m`), Reviews (`20/15m`), Coupons (`40/15m`), Uploads (`30/15m`). Programmatic `rateLimitOverrides` cannot be activated via env vars.

### Input, Document & API Security
- Helmet CSP tuned strictly for Razorpay & Google Identity (`script-src-attr 'none'`, `object-src 'none'`, `base-uri 'self'`).
- Fixed `client/public/offline.html` inline `onclick` handler caught by strict CSP during Sprint 4 E2E.
- Strict CORS origin allowlist, `express.json({ limit: "1mb" })`, recursive NoSQL/prototype sanitizer.
- CSV exports neutralize formula injection (`=`, `+`, `-`, `@`, tab, CR).
- PDF order summaries enforce owner/admin auth (`404` cross-user), `Cache-Control: no-store`, and immutable snapshot pricing.

### Commerce & Payment Integrity
- Explicit `PAYMENT_MODE=disabled|mock|test|live`: `mock` blocked in production; `test` strictly rejects `rzp_live_*` even when `ALLOW_LIVE_PAYMENTS=true`; `live` blocks `rzp_live_*` unless `ALLOW_LIVE_PAYMENTS="true"`.
- Razorpay sandbox orders store `paymentMethod: "razorpay_test"`, strictly separated from live `"razorpay"` captured revenue in analytics.
- Server-authoritative integer-paise calculation, atomic stock decrement, atomic guarded coupon `$inc`, idempotent verification, unique `razorpayPaymentId` replay prevention, raw-body HMAC webhook verification, out-of-order event safety, expiring online-only reservations, COD exemption + open-order cap (`5`).

### File Upload & Storage Security
- Admin-only `express.raw` upload endpoint; magic-byte validation (JPEG/PNG/WebP only); SVG/XML/HTML/executables rejected; 2 MB cap.
- Pure-JS decoded image dimension checks (`MAX_IMAGE_DIMENSION = 6000`, `MAX_IMAGE_PIXELS = 25,000,000`) defend against decompression bombs.
- Random UUID local filenames, strict path-traversal rejection, local static serving disabled when `NODE_ENV=production`.
- Cloudinary destroy strictly restricted by `/^shopwise-products\/prod_[a-f0-9-]+$/i` namespace regex.
- Zero arbitrary remote URL fetching (no SSRF vector).

### PWA Security
- Service worker (`client/public/sw.js`) strictly bypasses non-GET requests, `/api/`, `/uploads/`, `/admin`, `/orders`, `/checkout`, `/reset-password`, cross-origin requests, `token=`/`code=` URLs, PDFs, CSVs, and JSON responses.
- Offline navigation serves only static `offline.html` (never stale prices/inventory). No offline order or payment replay.

### Dependency & Secret Audit
- `npm audit --omit=dev` (root, `client`, `server`): **0 vulnerabilities**
- `npm audit --audit-level=high` (root including `playwright-core`, `lighthouse`): **0 vulnerabilities**
- Tracked-file secret scan (`git grep`): **0 leaked secrets**

## Known Limitations
- Live Google OAuth, live Resend email, live Cloudinary uploads, live OpenAI, and Razorpay sandbox checkout await external credentials before live verification.
- Single-server in-memory rate limiting resets on Render Free restarts/cold starts (acceptable for portfolio demo; Redis-backed store recommended for multi-instance production).
- Multi-document mutations use atomic conditional updates + compensating rollbacks (compatible with standalone local MongoDB as well as Atlas M0 replica sets).
