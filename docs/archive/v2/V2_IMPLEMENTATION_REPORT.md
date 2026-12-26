# Shopwise+ v2.0 Implementation Report

**Branch:** `feature/shopwise-v2` (ready for PR & merge to `main`)  
**Live v1.0.0:** https://shopwise-q9d2.onrender.com (untouched, HTTP `200 OK`)  
**Database:** MongoDB Atlas M0 (`ShopwiseCluster` / `shopwise-prod`)

## Sprint-by-Sprint Summary

- **Sprint 1 — AI & Discovery:** Hybrid natural-language search (`hybrid-local`, budget/category/typo aware), content-based recommendations (`ProductView.js`), recently viewed history with clear action, 2–4 item side-by-side comparison, enhanced multi-turn AI shopping assistant with prompt-injection guards.
- **Sprint 2 — Trust, Identity & Promotions:** Reviews & ratings with admin moderation and distinct `Demo order` vs. `Verified purchase` badges; integer-paise coupons & discounts with atomic guarded redemption; Google OAuth / OIDC RS256 JWKS verification + safe authenticated account linking.
- **Sprint 3 — Business Intelligence & Operations:** Admin analytics dashboard strictly separating live Razorpay revenue from COD/mock/Razorpay-test/pending/cancelled/refund-pending; formula-safe CSV export; in-memory `pdfkit` PDF summaries; durable email outbox + SHA-256 single-use password reset; secure product image management & multi-image gallery.
- **Sprint 4 — PWA, Hardening, Performance & Release Prep:** Installable PWA (`manifest.webmanifest`, PNG/maskable icons, CSP-clean `offline.html`, strict private-API cache exclusions); explicit `PAYMENT_MODE=test` sandbox guard; atomic notification claiming + stale recovery; JWT invalidation on password reset (`passwordChangedAt`); decoded image dimension bomb protection + Cloudinary namespace delete guard; reproducible `playwright-core` & `lighthouse` root `devDependencies`; route-based code splitting; font preconnect + skeleton grids + semantic heading fixes.

## Performance Measurements (Local v2.0 Production Build)

| Page | Preset | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|---|
| Home (`/`) | Mobile | **100** | **100** | **100** | **100** | 1.5 s | 1.5 s | 10 ms | 0.005 |
| Home (`/`) | Desktop | **100** | **100** | **100** | **100** | 0.5 s | 0.5 s | 0 ms | 0.001 |
| Products (`/products`) | Mobile | **100** | **100** | **100** | **100** | 1.5 s | 1.5 s | 10 ms | 0.002 |
| Product Detail (`/products/:id`) | Mobile | **86** | **100** | **100** | **100** | 1.5 s | 3.8 s | 10 ms | 0.099 |

## External Integration Status

- **Pending credentials (intentionally disabled in prod):** Razorpay test (`rzp_test_*`), Google OAuth (`GOOGLE_CLIENT_ID`), Resend (`EMAIL_MODE=live`), Cloudinary (`IMAGE_STORAGE_MODE=cloudinary`), OpenAI (`OPENAI_API_KEY`).
- **Blocked locally:** Docker Desktop daemon stopped (non-blocking for Render native Node.js deployment).
