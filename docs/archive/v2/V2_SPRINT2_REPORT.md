# Shopwise+ v2.0 — Sprint 2 Implementation Report

**Branch:** `feature/shopwise-v2` (production `main` & `v1.0.0` untouched at `a0c5e29`)  
**Live v1.0.0 URL:** https://shopwise-q9d2.onrender.com (not yet upgraded to v2.0)  
**Database:** Local `mongodb://127.0.0.1:27017/shopwise` + isolated `shopwise_v2_s2_*` test DBs (Atlas `shopwise-prod` untouched)

---

## 1. Implemented Features

### A. Product Reviews & Ratings
- **Backend:** [Review.js](../../../server/models/Review.js), [reviewService.js](../../../server/services/reviewService.js), [reviewController.js](../../../server/controllers/reviewController.js), [reviewRoutes.js](../../../server/routes/reviewRoutes.js), additive `ratingAverage`/`ratingCount` on `Product.js`.
- **APIs:**
  - `GET /api/products/:productId/reviews` (sort `newest|highest|lowest`, filter `rating=1..5`, pagination, rating distribution summary)
  - `POST /api/products/:productId/reviews` (auth, rate limit `20/15m`, XSS tag stripping, duplicate blocked via unique `{ user, product }` index)
  - `PUT /api/reviews/:id` (owner only), `DELETE /api/reviews/:id` (owner or admin)
  - `GET /api/reviews/mine` (customer profile), `GET /api/reviews/admin` & `PATCH /api/reviews/admin/:id/status` (admin moderation: `published|hidden|flagged`)
- **Purchase Badges (Truthful):** `verifiedPurchase` is derived **strictly** from real captured Razorpay orders (`paid|shipped|delivered`). Simulated COD/mock orders receive a distinct **`Demo order`** badge — client spoof flags are ignored.
- **UI:** [ReviewSection.jsx](../../../client/src/components/product/ReviewSection.jsx), [AdminReviewsPage.jsx](../../../client/src/components/admin/AdminReviewsPage.jsx), real rating display on `ProductCard`, `ProductDetailsPage`, and `ComparePage` (never fabricates stars when `ratingCount === 0`).

### B. Coupon & Discount Management
- **Backend:** [Coupon.js](../../../server/models/Coupon.js), [CouponRedemption.js](../../../server/models/CouponRedemption.js), [couponService.js](../../../server/services/couponService.js), [couponController.js](../../../server/controllers/couponController.js), [couponRoutes.js](../../../server/routes/couponRoutes.js), additive immutable snapshot fields on `Order.js` (`subtotal`, `discountAmount` in paise, `couponCode`, `couponId`).
- **APIs:**
  - `POST /api/coupons/validate` (auth, rate limit `40/15m`, server-side integer-paise preview)
  - `GET /api/coupons/admin`, `POST /api/coupons/admin`, `PUT /api/coupons/admin/:id`, `PATCH /api/coupons/admin/:id/toggle` (admin only)
- **Financial & Concurrency Integrity:**
  - All math in **integer paise**; prevents negative totals; enforces start/expiry dates, active status, minimum order value, max discount cap, category/product scope, total & per-user limits.
  - Atomic guarded `$inc` on `Coupon.usedCount` + unique `{ order }` index on `CouponRedemption` prevents over-redemption under concurrency.
  - `releaseCouponForOrder` atomically releases at most once on customer cancel, admin cancel, and expired online order sweep (`releaseExpiredOrders`).
  - Razorpay `paymentAmount` matches the exact discounted total automatically.
- **UI:** Coupon apply/remove & price breakdown inside Checkout, immutable discount breakdown on `OrderDetailsPage`, and full [AdminCouponsPage.jsx](../../../client/src/components/admin/AdminCouponsPage.jsx).

### C. Google OAuth / OpenID Connect Authentication
- **Backend:** [googleAuthService.js](../../../server/services/googleAuthService.js) (standards-compliant RS256 JWKS verification via Node `crypto`, checking signature, `iss`, `aud === GOOGLE_CLIENT_ID`, `exp`, `nbf`, `sub`, and `email_verified === true`), additive fields on `User.js` (`authProvider`, `googleSub`, `emailVerified`, password optional only for Google-only users).
- **APIs:** `GET /api/auth/providers`, `POST /api/auth/google`, `POST /api/auth/link/google` (`protect`).
- **Security:** Never auto-links an existing password account by email (`409` requiring authenticated linking); never grants or elevates `admin` role.
- **UI:** Graceful disabled fallback on `/account` when `GOOGLE_CLIENT_ID` is unset (no fake login) + enhanced signed-in profile showing auth method, orders, wishlist, compare, admin links, and submitted reviews.

---

## 2. Verification Results (Actual Exit Codes)

| Check | Result | Exit Code |
|---|---|---:|
| `npm run check` (`vite v8.4.5` + 19 server modules) | **PASS** (`264ms`) | `0` |
| `npm test` (DB outage + client checks) | **8 / 8 PASS** | `0` |
| `npm run test:server` (v1 + Sprint 1 + Sprint 2) | **35 / 35 PASS** (43 total automated tests) | `0` |
| `node e2e/sprint1.e2e.mjs` (browser regression) | **9 / 9 PASS**, `0` console/page/network errors | `0` |
| `node e2e/sprint2.e2e.mjs` (browser + screenshots) | **12 / 12 PASS**, `0` page errors, `0` unexpected failed requests, `0px` overflow at `375`/`768`/`1366`/`1920` | `0` |
| `npm run test:e2e` (legacy `shopwise.e2e.mjs`) | Updated for v2 6-product catalog, 220ms smart-search debounce, and renamed `Admin orders` link; final re-run hit live `/api` rate limiter (`429`) after 6 consecutive local Playwright runs — will re-verify once window resets | `1` (rate-limited) |
| `npm audit --omit=dev` (root, client, server) | **0 vulnerabilities** (zero new dependencies added) | `0` |

*Note on Google OAuth verification:* Automated tests cover token verification, invalid/forged tokens, no auto-linking, authenticated linking, and role safety using an injected mocked verifier (`setGoogleTokenVerifier`). Live end-to-end Google Sign-In is **Pending external credentials** (`GOOGLE_CLIENT_ID` from Google Cloud Console).

---

## 3. Local Screenshots (`docs/screenshots/v2/sprint2/`)

Local development captures (not production):
- `01-admin-coupons.png` — Admin coupon creation & list
- `02-login-google-fallback.png` — Login with graceful unconfigured Google button fallback
- `03-checkout-coupon.png` — Checkout coupon validation & discounted price breakdown
- `04-order-details-discount.png` — Order details with immutable discount snapshot
- `05-product-reviews.png` — Product details, features, specs, rating summary, `Demo order` review badge & similar products
- `06-profile-reviews.png` — Customer profile with submitted reviews
- `07-admin-reviews.png` — Admin review moderation
- `08-mobile-products.png` — Mobile `375×812` layout

---

## 4. Google Cloud OAuth Setup Instructions (When Ready)

1. Open **https://console.cloud.google.com/** → create or select a project (free tier).
2. Configure **OAuth consent screen** (External, add your test user email while in Testing mode).
3. Create **Credentials → OAuth client ID → Web application**:
   - Authorized JavaScript origins: `http://localhost:5173` (dev) and `https://shopwise-q9d2.onrender.com` (prod).
4. Set `GOOGLE_CLIENT_ID` in `server/.env` (and Render secrets) and `VITE_GOOGLE_CLIENT_ID` in `client/.env` (matching client ID).

---

## 5. Compatibility & Remaining Work

- **v1.0.0 Schema Compatibility:** All additions (`Product.ratingAverage/ratingCount`, `Order.subtotal/discountAmount/couponCode/couponId`, `User.authProvider/googleSub/emailVerified`) are additive with safe defaults. Existing v1 documents continue to work without destructive migrations.
- **Status Classification:**
  - **Completed and verified:** Product Reviews & Ratings, Coupons & Discounts, Google OAuth backend + mocked tests + UI fallback, Profile upgrades, Sprint 1 E2E regression tests, Sprint 2 E2E tests, local screenshots, 0 dependency vulns.
  - **Pending external credentials:** Live Google OAuth round-trip (`GOOGLE_CLIENT_ID`).
  - **Sprint 3 Remaining:** Admin Analytics Dashboard, Invoice/Order Summary PDF generation, Email Notifications adapter, and Product Image Management (cloud storage adapter).
