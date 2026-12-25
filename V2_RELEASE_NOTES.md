# Shopwise+ v2.0.0 Release Notes

> **Live Production Release:** https://shopwise-q9d2.onrender.com · Verified `HTTP 200 OK`, `database: "connected"`, `16/16` live QA checks, live Lighthouse `92–99` Performance / **`100`** Accessibility, Best Practices & SEO.

## Highlights

- **AI & Discovery (Sprint 1):** Hybrid natural-language product search (`hybrid-local`, budget/category/typo aware), personalized content-based recommendations, recently viewed history with clear control, 2–4 item side-by-side product comparison, enhanced multi-turn AI shopping assistant with prompt-injection guards.
- **Trust, Identity & Promotions (Sprint 2):** 1–5 star product reviews with edit/delete, admin moderation, and strict `Demo order` vs. `Verified purchase` badges; server-authoritative integer-paise coupon & discount engine with concurrency-safe atomic redemption; Google OAuth / OIDC backend RS256 JWKS verification + safe account linking.
- **Business Intelligence & Operations (Sprint 3):** Advanced admin analytics dashboard separating real captured Razorpay revenue from simulated COD, mock, Razorpay test mode, pending online, cancelled, and refund-pending totals; CSV export with formula-injection neutralization; in-memory `pdfkit` order summaries with demonstration disclaimers; durable email outbox + SHA-256 single-use password reset; secure product image management & multi-image gallery.
- **PWA, Hardening & Performance (Sprint 4):** Installable Progressive Web App (manifest, PNG/maskable icons, CSP-clean offline fallback, strict private-API cache exclusions, update prompt); route-based code splitting (−14.9% initial JS payload); explicit `PAYMENT_MODE=test` sandbox guard; atomic notification claiming + stale recovery; session invalidation on password reset; decoded image dimension bomb protection; reproducible `playwright-core` & `lighthouse` root `devDependencies`; full isolated E2E suite in GitHub Actions.
