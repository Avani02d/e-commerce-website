# Changelog

## [Unreleased] — Preview Branch
- **Changed:** Reorganized repository structure into a clean `docs/` hierarchy (`architecture/`, `api/`, `guides/`, `design/`, `security/`, `testing/`, `portfolio/`, `releases/`, `reports/`, `archive/`), grouped `client/src/components/` by responsibility, moved route-level views to `client/src/pages/`, and added `images/` to `vercel.json` SPA exclusions.
- **Added:** `docs/README.md`, `docs/assets/social-preview.png`, redesigned `docs/assets/banner.svg`, redesigned `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `.github/ISSUE_TEMPLATE/`, `.github/PULL_REQUEST_TEMPLATE.md`, and `.github/dependabot.yml`.
- **Added (v3.0 preview branch, not yet merged/tagged):** Editorial light/dark design system, 13 bundled WebP studio product images (`490.5 KB`), Quick View modal, Cart Drawer, fullscreen product gallery Lightbox, and unified `AdminSidebar`.

## [v2.1.0] — Released & Live (2026-12-26)
- **Changed:** Migrated primary cloud hosting from Render Free to **Vercel Hobby** (`https://shopwise-plus.vercel.app`, single project: `client/dist` on Edge CDN + Express 5 via `api/index.js` in `bom1` Mumbai) while retaining MongoDB Atlas M0 (`shopwise-prod`).
- **Added:** Global cached MongoDB connection pooling with failure recovery and model reuse guards across all 10 existing Mongoose models.
- **Added:** Atomic MongoDB-backed shared rate limiting (`RateLimitCounter` TTL model + `MongoRateLimitStore`) with automatic in-memory fallback during DB outages.
- **Added:** Fail-closed `CRON_SECRET`-protected `GET/POST /api/internal/maintenance/sweep` paired with daily Hobby cron (`0 3 * * *`) and throttled opportunistic reservation reconciliation (`reconcileExpiredOrdersIfDue()`).
- **Fixed:** Included `razorpay_test` orders in `releaseExpiredOrders()` expiry sweep and moved webhook reconciliation after HMAC signature verification.
- **Added:** `server/tests/vercel-serverless.test.js` (`7` tests) and full Vercel migration/QA/rollback documentation.
- **Verified:** `63/63` automated, `65/65` isolated E2E, `17/17` live Vercel QA (`145/145` total), `0` vulnerabilities, live Lighthouse `100` desktop / `99` mobile home / `99` mobile catalog / `93` mobile detail.
- **Preserved:** Tag `v2.0.0` (`bf1b9aa`) unchanged and Render service preserved as rollback pending explicit decommissioning approval.

## [v2.0.0] — Released & Live (2026-12-25)
- **Added:** Hybrid natural-language product search (`hybrid-local`), personalized recommendations, recently viewed history, 2–4 product comparison, multi-turn AI shopping assistant.
- **Added:** Product reviews & ratings with moderation and `Demo order` vs. `Verified purchase` badges.
- **Added:** Server-authoritative integer-paise coupon & discount system with concurrency-safe redemption.
- **Added:** Google OAuth / OIDC RS256 JWKS verification and safe authenticated account linking.
- **Added:** Advanced admin analytics dashboard (strict revenue separation, pure SVG/CSS charts, CSV export with formula-injection neutralization).
- **Added:** In-memory PDF order summary generation (`pdfkit`) with demonstration disclaimers.
- **Added:** Durable email outbox (`disabled`/`preview`/`live` Resend REST) with atomic claiming and SHA-256 single-use password reset with JWT invalidation.
- **Added:** Secure product image management (magic-byte + decoded dimension validation, path-traversal protection, multi-image gallery, Cloudinary namespace-scoped adapter).
- **Added:** Installable Progressive Web App (manifest, PNG/maskable icons, CSP-clean offline fallback, private-API cache exclusions).
- **Added:** Explicit `PAYMENT_MODE=test` sandbox guard separating `razorpay_test` from live revenue.
- **Changed:** Route-based code splitting reduced initial JS bundle by ~14.9% (`304.97 kB` / `93.44 kB` gzip).
- **Changed:** Reproducible `playwright-core` and `lighthouse` declared as root `devDependencies`; isolated E2E suites added to CI.

## [v1.0.0] — Deployed (2026-12-24)
- Initial hardened full-stack e-commerce MVP deployed on Render Free + MongoDB Atlas M0 with MIT License, server-authoritative order-first payments (`PAYMENT_MODE=disabled`), COD reservation separation, and AI catalog-aware demo fallback.
