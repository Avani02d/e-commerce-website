# Shopwise+ — Portfolio, Resume & Interview Guide

**GitHub:** https://github.com/Avani02d/e-commerce-website  
**Live Website:** https://shopwise-plus.vercel.app *(migrated from Render Free; Render kept as rollback)*  
**Release:** `v1.0.0` · **License:** MIT

## 30-Second Project Introduction

Shopwise+ is a full-stack, AI-assisted e-commerce platform I built with React 19, Vite, Express 5, and MongoDB 8. Beyond core shopping, cart, wishlist, order tracking, and admin workflows, I focused heavily on production engineering: server-authoritative order-first payments, raw-body Razorpay webhook verification, atomic stock reservation with automatic expiry for abandoned online checkouts, strict separation between COD and online orders, a catalog-grounded AI assistant fallback, and automated security/E2E tests in CI.

## Resume-Ready Project Description

**Shopwise+ — AI-Assisted Full-Stack E-Commerce Platform**  
*React 19, Vite, Node.js, Express 5, MongoDB, Mongoose, JWT, Razorpay, OpenAI, Docker, GitHub Actions, Playwright*  
GitHub: `https://github.com/Avani02d/e-commerce-website` · Live Demo: `https://shopwise-plus.vercel.app`

- Built a responsive full-stack storefront and role-protected admin console featuring dark/light themes, search/filter/sort, wishlists, stock-aware carts, order tracking timelines, and catalog/order CRUD.
- Engineered an **order-first, server-authoritative payment pipeline** computing totals in integer paise from MongoDB, enforcing timing-safe HMAC verification, replay protection via unique indexes, raw-body webhook validation, explicit `PAYMENT_MODE=disabled|mock|live`, and an `rzp_live_*` real-money guard.
- Implemented **atomic inventory reservation and lifecycle separation**: confirmed COD orders remain exempt from online expiry, while abandoned unpaid online orders auto-cancel and restock once via a startup-and-interval `findOneAndUpdate` sweeper; late captures flag `refund_pending` for reconciliation.
- Hardened the Express 5 API with HS256 JWT validation, DB-backed admin role re-checks, Helmet CSP tuned for Razorpay, strict CORS, in-place NoSQL/prototype sanitization, route-specific rate limits, and fail-closed HTTP `503` DB outage responses.
- Achieved **0 production dependency vulnerabilities**, **97/100/100/100** live production Lighthouse scores (warm Render Free instance), **31/31** automated backend/outage/client checks, **18/18** local E2E checks, and **13/13** live HTTPS QA checks across 4 viewports.

## LinkedIn Project Announcement (Draft for Review)

> Excited to share **Shopwise+** — a full-stack, AI-assisted e-commerce platform built with React 19, Vite, Express 5, and MongoDB!
>
> Instead of stopping at a basic CRUD storefront, I focused on real-world backend security, reliability, and QA:
> • **Order-first, server-authoritative payments** — integer-paise pricing from MongoDB, timing-safe HMAC verification, raw-body Razorpay webhooks with duplicate/out-of-order protection, and an explicit `PAYMENT_MODE=disabled|mock|live` safety switch.
> • **Clean COD vs. online order lifecycles** — confirmed COD orders never expire, while abandoned unpaid online checkouts release stock atomically after 30 minutes (and late captures flag `refund_pending` for manual reconciliation).
> • **Security hardening** — HS256 JWTs, DB-backed admin role re-validation, Helmet CSP, strict CORS, Express 5-compatible NoSQL sanitization, route-specific rate limiters, and HTTP `503` database outage protection.
> • **Catalog-aware AI assistant** — grounded only in public product data with timeouts, rate limits, and demo fallback.
> • **Verified quality** — 31/31 automated tests, 18/18 local E2E + 13/13 live QA checks, 0 dependency vulnerabilities, and **97/100/100/100** live production Lighthouse scores.
>
> Live Demo: https://shopwise-plus.vercel.app
> GitHub: https://github.com/Avani02d/e-commerce-website
>
> #FullStack #React #NodeJS #Express #MongoDB #WebSecurity #DevOps #SoftwareEngineering #PortfolioProject

## GitHub Repository Description & Topics

- **Description:** Shopwise+ is an AI-assisted full-stack e-commerce application featuring secure authentication, intelligent shopping assistance, inventory management, order tracking, admin controls, automated testing, and cloud deployment.
- **Topics:** `react`, `nodejs`, `express`, `mongodb`, `ecommerce`, `full-stack`, `artificial-intelligence`, `razorpay`, `jwt`, `docker`, `github-actions`, `playwright`, `render`, `rest-api`, `portfolio-project`

## 2-Minute Live Demonstration Script

1. **0:00–0:20 — Storefront & Theme:** Open Home, toggle Light/Dark mode, mention stack (`React 19 + Vite + Express 5 + MongoDB 8`).
2. **0:20–0:45 — Discovery:** Open Products, search `"Sneakers"`, filter category, sort by price, open Product Details (live stock count), save to Wishlist.
3. **0:45–1:15 — Secure Checkout & Lifecycle:** Sign in, add to stock-aware cart, adjust quantities, go to Checkout — explain order-first integer-paise calculation, clear demo/COD disclosure when `PAYMENT_MODE=disabled`, and why COD orders never expire while unpaid online reservations auto-release after 30 min.
4. **1:15–1:35 — Tracking & AI Assistant:** Show Order Details timeline, cancel order (showing stock restoration), and ask the AI assistant `"footwear"` to show catalog-only grounding in demo mode.
5. **1:35–2:00 — Admin & CI:** Show `/admin/orders` & `/admin/catalog`, highlight DB-backed role verification, `/api/health`, and GitHub Actions CI.

## Technical Interview Questions & Answers (20 — Grounded in Actual Implementation)

1. **Why use an order-first payment flow instead of paying before creating the order?**  
   Paying first risks taking money without persisting an order if order creation fails, and invites client-supplied price tampering. Creating the order first reserves stock and calculates totals strictly from MongoDB.
2. **Why calculate payment totals in paise instead of rupees?**  
   Floating-point math causes rounding errors. Integer minor units (`Math.round(price * 100)`) stay exact and match Razorpay's API contract.
3. **How do you prevent client-side price manipulation?**  
   `createOrder` fetches prices from MongoDB ignoring `req.body.price`, and `createPaymentOrder` ignores `req.body.amount`, deriving the charge strictly from `order.paymentAmount`.
4. **How do you distinguish confirmed COD orders from abandoned online orders?**  
   COD orders store `paymentMethod: "cod"` with no `reservationExpiresAt`. `releaseExpiredOrders` explicitly filters `paymentMethod: { $in: ["online", "mock", "razorpay"] }`.
5. **How do you prevent abandoned online checkouts from locking inventory forever?**  
   `reservationExpiresAt` defaults to 30 minutes. `releaseExpiredOrders` runs on startup (covering free-tier sleep/wake) and every 5 minutes, atomically claiming expired orders via `findOneAndUpdate` before restocking.
6. **How do you prevent double restocking on concurrent cancellations or sweeps?**  
   Cancellation transitions are conditional (`status: { $in: ["pending", "paid"] }` for users, `{ $ne: "cancelled" }` for admins, and `reservationExpiresAt: { $lte: now }` for the sweeper). Only the single winning atomic update calls `restockOrderItems`.
7. **How do you prevent overselling the last unit under concurrent checkouts?**  
   Stock is decremented atomically per item with `Product.findOneAndUpdate({ _id, stock: { $gte: quantity } }, { $inc: { stock: -quantity } })`, rolling back any previously reserved items if a later item fails.
8. **How do you prevent duplicate product IDs in a single order from bypassing stock checks?**  
   `createOrder` aggregates quantities per `productId` in a `Map` before validating stock and running atomic decrements.
9. **How do you prevent payment replay attacks across two orders?**  
   `Order.razorpayPaymentId` has a unique sparse MongoDB index, and `verifyPayment` checks order ownership and exact `razorpayOrderId` binding.
10. **How do you handle duplicate or out-of-order webhooks?**  
    Processed event IDs are stored in `processedWebhookEvents` (`$addToSet`). `payment.failed` only updates `{ paymentStatus: { $in: ["unpaid", "pending"] }, status: "pending" }` so it never downgrades paid or cancelled orders.
11. **Why mount `express.raw()` before `express.json()` for webhooks?**  
    HMAC signature verification must run over the exact raw bytes sent by Razorpay; parsing and re-serializing JSON alters whitespace/key order and breaks signature checks.
12. **What happens if a payment capture webhook arrives after an order expired or was cancelled?**  
    It never reopens the cancelled order (its stock may already be sold). It records `paymentStatus: "refund_pending"` so operations can reconcile and issue a refund manually.
13. **How do you ensure a public demo can never accidentally charge real money?**  
    `PAYMENT_MODE` defaults to `"disabled"` (returning `503`), `"mock"` is rejected when `NODE_ENV=production`, and any `rzp_live_*` key is blocked unless `ALLOW_LIVE_PAYMENTS="true"`.
14. **Why re-check the user's role in MongoDB inside `adminOnly`?**  
    JWTs are stateless until expiry. Querying `User.findById(req.user.id).select("role")` revokes access immediately when an admin is demoted or deleted.
15. **How does NoSQL injection sanitization stay compatible with Express 5?**  
    Express 5 exposes `req.query` as a getter, so `sanitizeMiddleware.js` mutates keys in place on `req.body`, `req.params`, and `req.query` rather than reassigning `req.query`.
16. **Why use timing-safe comparison (`crypto.timingSafeEqual`) for signatures?**  
    Standard string comparison short-circuits on the first mismatched byte, leaking timing information. Checking equal buffer length and calling `timingSafeEqual` avoids timing side channels.
17. **What happens during a MongoDB outage?**  
    `databaseRequired` returns HTTP `503` on auth, cart, order, payment, and admin product writes; `/api/health` returns `503` (`database: "unavailable"`); `GET /api/products` falls back to demo catalog items; `AuthContext` preserves sessions on `503` and only signs out on `401`/`403`.
18. **How did you fix the `api.js` header bug caught by E2E testing?**  
    Spreading `...options` after `headers` dropped `Content-Type: application/json` on authenticated writes. Destructuring `{ headers, ...rest }` and spreading `...rest` before `headers` fixed it permanently.
19. **Why use a Vite `/api` proxy instead of hardcoding `VITE_API_URL=http://localhost:5000/api`?**  
    Hardcoding `localhost:5000` in `.env` baked it into production bundles and violated Helmet's `connect-src 'self'` CSP. Proxying locally and using same-origin `/api` in production keeps CSP tight and deployment portable.
20. **How does the AI assistant protect customer privacy and prevent hallucinations?**  
    Only public product fields (`name`, `category`, `price`, `stock`) are sent to OpenAI with a strict system instruction never to invent details or perform mutations. Requests have a 15-second timeout, 1000-character limit, and dedicated rate limit (`30/15m`), with automatic demo fallback when `OPENAI_API_KEY` is unset.

---

## Version 2.0.0 — Live Production Release (https://shopwise-q9d2.onrender.com)

> **Official Release `v2.0.0`** merged via PR #1 (`daaaaae`), GitHub Actions CI green (`push` + `pull_request`), **121/121** automated & E2E checks, **16/16** live production QA checks, **0** vulnerabilities, and live warm Lighthouse scores: Home Mobile **`94/100/100/100`**, Home Desktop **`99/100/100/100`**, Products Mobile **`98/100/100/100`**, Product Detail Mobile **`92/100/100/100`**.

### 5-Minute Technical Walkthrough

1. **Architecture & Bundle Strategy (0:00–1:00):** React 19 + Vite code-splitting (`304.97 kB` initial JS / `93.44 kB` gzip, 10 lazy route chunks), Express 5 hardened API, MongoDB 8 additive schemas.
2. **AI & Discovery (1:00–2:00):** Hybrid local search (`searchService.js`: budget/category parsing, synonyms, Levenshtein typo tolerance), content-based recommendations (`ProductView.js` + real purchase signals), 2–4 item grounded comparison, multi-turn assistant with forged-role rejection.
3. **Trust, Promotions & Identity (2:00–3:00):** Reviews with strict `Demo order` vs. `Verified purchase` badges; integer-paise coupons with atomic guarded `$inc` and single-use rollback; Google OIDC RS256 JWKS verification with key-rotation retry and no email auto-linking.
4. **Admin Intelligence & Reliability (3:00–4:00):** Aggregation-based analytics strictly separating live Razorpay revenue from COD/mock/Razorpay-test/pending/cancelled/refund-pending; formula-safe CSV export; in-memory `pdfkit` PDF summaries; durable email outbox with atomic worker claiming; SHA-256 single-use password reset with `passwordChangedAt` JWT invalidation; magic-byte + pixel-dimension validated image uploads.
5. **PWA, Security & CI (4:00–5:00):** Installable PWA with CSP-clean `offline.html` and strict private-API cache exclusions; reproducible root `playwright-core` + `lighthouse` devDependencies; isolated temp-DB E2E runner; GitHub Actions running unit, integration, E2E, audit, and secret scans.

### Additional Technical Interview Questions & Answers (21–40)

21. **How does hybrid local natural-language search work without paid embedding APIs?**  
    `searchService.js` parses budget bounds (`under ₹2,000`), categories, stock intent, and concept synonyms, combines token overlap with Levenshtein/bigram typo tolerance, ranks matches deterministically, and honestly labels `mode: "hybrid-local"`.
22. **How do you handle cold-start users in the recommendation engine?**  
    When a visitor has no browsing/cart/order history, `recommendationService.js` serves real catalog items ranked by availability and recorded view/sale counts without inventing popularity numbers.
23. **How do you avoid leaking another user's browsing history in recommendations?**  
    `ProductView` queries are strictly filtered by `req.user.id` derived from the verified JWT; guests rely only on local browser IDs.
24. **How do you prevent forged `system` messages in multi-turn AI chat?**  
    `aiController.js` validates conversation history entries strictly against an allowlist of `user` and `assistant` roles and truncates length before prompting.
25. **Why show a separate `Demo order` badge instead of `Verified purchase` on COD reviews?**  
    Truthfulness: only genuinely paid online Razorpay orders qualify as `verifiedPurchase`; demonstration COD/mock orders receive an explicitly labeled demo indicator.
26. **How do you prevent concurrent coupon over-redemption?**  
    `reserveCouponForOrder` uses an atomic `findOneAndUpdate` checking `usedCount < totalUsageLimit` alongside `CouponRedemption` uniqueness and compensates with a single-use release on cancellation or expiry.
27. **How does Google OAuth prevent account takeover via email matching?**  
    `googleSignIn` looks up users strictly by immutable `googleSub`. If an email matches an existing password account without a linked `googleSub`, it returns HTTP `409` and requires authenticated password login + `/api/auth/link/google`.
28. **How does your JWKS verifier handle Google signing key rotation?**  
    It caches Google's public keys honoring `Cache-Control` (capped at 6h) and performs a single forced refresh when an incoming token presents an unknown `kid`.
29. **Why separate `PAYMENT_MODE=test` from `PAYMENT_MODE=live`?**  
    `test` unconditionally rejects `rzp_live_*` even if `ALLOW_LIVE_PAYMENTS=true` and writes `paymentMethod: "razorpay_test"`, guaranteeing sandbox transactions never pollute live captured revenue analytics.
30. **Why generate PDF order summaries in memory with `pdfkit` instead of writing to disk?**  
    Render Free uses ephemeral container storage. Streaming/buffering PDFs in memory avoids leaked temp files, disk exhaustion, and broken links after restarts.
31. **Why use `INR` instead of the `₹` symbol inside `pdfkit`?**  
    `pdfkit`'s built-in Helvetica font lacks the Unicode Rupee glyph and renders a broken box; `INR 1,299.00` renders cleanly and unambiguously across all PDF viewers.
32. **How do you prevent CSV formula injection in admin exports?**  
    `escapeCsvCell` prefixes any cell starting with `=`, `+`, `-`, `@`, tab, or CR with a single quote `'` before standard RFC 4180 quoting.
33. **How does the email outbox avoid double-sending across overlapping workers?**  
    `deliverNotification` atomically claims rows via `findOneAndUpdate({ status: { $in: ["pending", "failed"] }, $expr: { $lt: ["$attempts", "$maxAttempts"] } }, { $set: { status: "processing" }, $inc: { attempts: 1 } })`, and `processPendingNotifications` recovers stale `processing` rows older than 5 minutes.
34. **How are password reset tokens protected against database leaks and replay?**  
    Only SHA-256 hashes are stored with a TTL index (`expiresAt`). Claims are atomic (`usedAt: null`), single-use, and never stored inside notification previews (`[redacted reset link]`).
35. **How do existing JWTs get invalidated after a password reset?**  
    `resetPassword` sets `user.passwordChangedAt = new Date()`, and `authMiddleware.protect` rejects any JWT whose `iat` predates `passwordChangedAt`.
36. **Why validate both magic bytes and decoded image dimensions on upload?**  
    Extensions and `Content-Type` headers are trivially spoofed (e.g., SVG as PNG). Magic-byte inspection enforces real JPEG/PNG/WebP headers, while pure-JS dimension parsing blocks decompression bombs (`>6000px` or `>25M` pixels).
37. **How do you prevent arbitrary Cloudinary asset deletion?**  
    `deleteStoredImage` validates the `publicId` strictly against `/^shopwise-products\/prod_[a-f0-9-]+$/i` before calling the destroy API.
38. **Why exclude `/api/`, `/admin`, `/orders`, and `token=` URLs from the service worker?**  
    Caching authenticated responses or reset links risks exposing private data on shared devices and showing stale prices/inventory. Only versioned static assets and `offline.html` are cached.
39. **How did you fix the inline event handler CSP violation on `offline.html`?**  
    Sprint 4 E2E caught `<button onclick="window.location.reload()">` violating Helmet's `script-src-attr 'none'`. Replacing it with a plain `<a href="../../../../">Try again</a>` eliminated the error without weakening CSP.
40. **How did you eliminate temporary scratch directories for E2E & Lighthouse testing?**  
    `playwright-core` and `lighthouse` were added as root `devDependencies` (keeping `client/` and `server/` production installs minimal), and `e2e/run-isolated.mjs` runs every suite cleanly against an ephemeral temp MongoDB database with programmatic rate-limit overrides.
