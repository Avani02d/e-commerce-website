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

### Sprint 3 — Operations & Integrations (Planned Next)
8. **Admin Analytics Dashboard** (real DB aggregations, clearly separating simulated COD value vs. captured revenue vs. cancelled vs. pending online).
9. **Order Summary / Invoice PDF Generation** (server-authoritative data, ownership/admin checks, clearly marked demonstration document).
10. **Email Notifications** (adapter interface + disabled by default until free-tier SMTP/provider credentials are supplied).
11. **Product Image Management** (cloud storage adapter — no reliance on Render ephemeral disk — validation, compression, fallback images).

### Sprint 4 — Payments, PWA & Final Release (Planned Next)
12. **Razorpay Test-Mode Checkout** (requires `rzp_test_*` keys + webhook secret; `ALLOW_LIVE_PAYMENTS=false`).
13. **Progressive Web App (PWA)** (manifest, icons, safe static-only service worker, offline fallback — never caches private API responses).
14. **UI/UX Polish, Full Security/E2E/Lighthouse Verification, PR to `main`, & `v2.0.0` Release.**

---

## Free-Tier Constraints

- No paid APIs, paid vector databases, or paid cloud storage are introduced.
- `PAYMENT_MODE=disabled` and AI demo/local hybrid modes stay active by default.
- Production `main` branch and Atlas `shopwise-prod` are never modified directly from `feature/shopwise-v2`.
