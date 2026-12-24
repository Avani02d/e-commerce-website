# Changelog

## [v2.0.0-rc] — Unreleased (`feature/shopwise-v2`)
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
