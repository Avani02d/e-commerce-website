# Shopwise+ Version 2.0 Implementation Plan

**Base Release:** `v1.0.0` (commit `a0c5e29`, live on https://shopwise-q9d2.onrender.com)  
**Development Branch:** `feature/shopwise-v2` (production `main` remains untouched until PR review & approval)  
**Databases:** Local dev uses `mongodb://127.0.0.1:27017/shopwise`; automated tests use isolated `shopwise_test_*` DBs; production remains strictly on Atlas `shopwise-prod`.

---

## Rollback Procedures

- **Render Rollback:** Render Dashboard → `shopwise` → **Deploys** → click **Rollback** on the last healthy `v1.0.0` deploy (`a0c5e29`).
- **Git Rollback:** `v1.0.0` tag points immutably to the verified production release (`git checkout v1.0.0`).
- **Database Safety:** All v2 schema additions are optional/additive with safe defaults (`viewCount: 0`, `soldCount: 0`, `tags: []`, `features: []`, `specs: {}`), so v1.0.0 code continues to read v2 documents without breaking.

---

## Sprint Roadmap

### Sprint 1 — AI & Discovery (Implementing Now)
1. **Hybrid Semantic Product Search** (`server/services/searchService.js`, `GET /api/products/search`):
   - Natural-language parser extracting budget (`under ₹2,000`, `between X and Y`, `affordable`), category, availability, synonyms, and concept mappings.
   - Fuzzy/typo tolerance (Levenshtein + character bigrams) and ranked scoring with transparent `matchReasons`.
   - Honest `mode: "hybrid-local"` response (free-tier, zero paid API required); optional OpenAI embedding hook documented for later opt-in.
   - Helpful empty-result suggestions.
2. **Personalized Recommendation Engine** (`server/services/recommendationService.js`, `server/models/ProductView.js`, `/api/recommendations`):
   - Content-based similarity (category, tags, token overlap, price proximity).
   - Signals: recently viewed, cart items, user's own purchase history (strictly scoped to `req.user.id`), real `viewCount`/`soldCount`.
   - Cold-start strategy for guests/new users (never invents popularity or reviews).
   - Clear browsing history endpoint (`DELETE /api/recommendations/recent`).
3. **AI Product Comparison** (`server/services/comparisonService.js`, `POST /api/products/compare`, `/compare`):
   - Compare 2–4 products side-by-side using real catalog attributes only.
   - Deterministic pros/cons & value-for-money summary (optional OpenAI summary when `OPENAI_API_KEY` is configured).
4. **Enhanced Multi-Turn AI Shopping Assistant** (`server/controllers/aiController.js`, `Chatbot.jsx`):
   - Multi-turn conversation history validation (no forged `system` roles).
   - Intent routing (search, budget recommendations, comparison, availability).
   - Prompt-injection safeguards, clickable product links, suggested question chips, conversation reset.

### Sprint 2 — Trust, Identity & Promotions (Completed on `feature/shopwise-v2`)
5. **Product Reviews & Ratings** — Implemented & verified (`Review.js`, `reviewService.js`, `reviewController.js`, `ReviewSection.jsx`, `AdminReviewsPage.jsx`).
6. **Google OAuth / OIDC Sign-In** — Backend RS256 JWKS verifier, safe authenticated linking, UI fallback implemented & unit-tested with mocked verifier; live round-trip pending `GOOGLE_CLIENT_ID`.
7. **Coupons & Discounts** — Implemented & verified (`Coupon.js`, `CouponRedemption.js`, `couponService.js`, `couponController.js`, `AdminCouponsPage.jsx`, Checkout integration).

### Sprint 3 — Operations & Integrations (Completed on `feature/shopwise-v2`)
8. **Admin Analytics Dashboard** — Implemented & verified (`analyticsService.js`, `analyticsController.js`, `analyticsRoutes.js`, `AdminAnalyticsPage.jsx`, pure SVG/CSS charts, CSV export with formula-injection neutralization).
9. **Order Summary / Invoice PDF Generation** — Implemented & verified (`invoiceService.js` via `pdfkit`, `invoiceController.js`, `invoiceRoutes.js`, owner/admin auth, `Demonstration Order Summary` disclaimer).
10. **Email Notifications & Password Reset** — Outbox, templates, preview/retry UI, and SHA-256 single-use password reset implemented & verified (`disabled`/`preview`); live Resend delivery awaits external credentials (`EMAIL_MODE=live`, `EMAIL_API_KEY`, `EMAIL_FROM`).
11. **Product Image Management** — Magic-byte validation, SVG/executable rejection, 2 MB cap, random filenames, path-traversal protection, multi-image gallery, primary toggle implemented & verified (`local` dev); Cloudinary adapter awaits external credentials (`IMAGE_STORAGE_MODE=cloudinary`).

### Sprint 4 — Payments, PWA & Final Release (Release Candidate Ready on `feature/shopwise-v2`)
12. **Razorpay Test-Mode Checkout** — Explicit `PAYMENT_MODE=test` added (blocks `rzp_live_*` unconditionally, separates `razorpay_test` from live revenue in analytics); awaits `rzp_test_*` keys for live sandbox round-trip.
13. **Progressive Web App (PWA)** — Implemented & verified (`manifest.webmanifest`, PNG/maskable icons, CSP-clean `offline.html`, strict private-API cache exclusions in `sw.js`, `PwaManager.jsx` install/offline/update banners).
14. **UI/UX, Bundle Optimization, Lighthouse & Release Prep** — Route-based code splitting (−14.9% initial JS payload), reproducible `playwright-core` & `lighthouse` root `devDependencies`, isolated E2E suites in CI, **56/56** automated tests + **65/65** E2E checks passing, fresh local Lighthouse (`99/100/100/100` mobile home, `100/100/100/100` desktop home), `0` vulnerabilities, `0` leaked secrets. Awaiting user approval to merge PR into `main` and deploy `v2.0.0`.

---

## Free-Tier Constraints

- No paid APIs, paid vector databases, or paid cloud storage are introduced.
- `PAYMENT_MODE=disabled` and AI demo/local hybrid modes stay active by default.
- Production `main` branch and Atlas `shopwise-prod` are never modified directly from `feature/shopwise-v2`.
