# Shopwise+ — Portfolio & Interview Guide

## Short Project Description

Shopwise+ is a security-hardened, full-stack AI-assisted e-commerce platform built with React, Vite, Express 5, MongoDB/Mongoose, JWT authentication, Razorpay payments (with mock dev mode), and an OpenAI shopping assistant fallback.

## Detailed Project Description

Shopwise+ demonstrates end-to-end production engineering for a modern storefront and operations console. Customers can browse, search, filter, and sort products, manage wishlists and persistent stock-aware carts, authenticate via HS256 JWT sessions, place orders with server-authoritative pricing and atomic inventory reservation, track order timelines, cancel orders with automatic stock restoration, and chat with a catalog-aware AI shopping assistant. Administrators get a role-protected console for catalog CRUD, order metrics, search/filtering, order detail inspection, and status transitions.

The backend enforces production security controls including order-first server-calculated payment amounts in integer paise, timing-safe HMAC-SHA256 payment verification, raw-body webhook validation with duplicate/out-of-order event protection, expiring inventory reservations for abandoned unpaid orders, database-backed admin role re-validation, Helmet CSP tuned for Razorpay, NoSQL/prototype sanitization, route-specific rate limiting, and fail-closed HTTP 503 outage protection.

## Resume-Ready Bullet Points

- Built **Shopwise+**, a full-stack e-commerce platform (React 19, Vite, Express 5, MongoDB/Mongoose) with customer storefront, JWT authentication, persistent carts, order tracking timelines, and a role-protected admin dashboard.
- Remediated critical payment vulnerabilities by redesigning checkout into an **order-first, server-authoritative** Razorpay pipeline with integer-paise calculation, timing-safe HMAC verification, idempotent replay protection, raw-body webhook handling, and atomic expiring inventory reservations.
- Hardened Express API security using HS256 JWT checks, DB-backed admin role re-validation, Helmet CSP, strict CORS, NoSQL operator sanitization, route-specific rate limiting, mass-assignment whitelisting, and fail-closed HTTP 503 outage responses.
- Integrated a catalog-aware AI shopping assistant powered by the OpenAI API with strict input/timeout guards, zero-PII catalog grounding, and automatic demo fallback when API keys are absent.
- Engineered automated regression tests (24+ integration, outage, payment-security, and client checks using `node:test`), multi-stage non-root Docker builds, Render deployment blueprints, and GitHub Actions CI with a MongoDB 8 service container.

## GitHub Repository Description

Full-stack AI-assisted e-commerce platform (React, Vite, Express 5, MongoDB, Razorpay, OpenAI) featuring server-authoritative payments, atomic inventory reservation, webhook replay protection, and role-based admin tools.

## Suggested GitHub Topics

`ecommerce` `react` `vite` `nodejs` `express` `mongodb` `mongoose` `jwt-authentication` `razorpay` `openai` `docker` `github-actions` `security` `full-stack` `portfolio-project`

## LinkedIn Project Description

I built **Shopwise+**, a full-stack AI-assisted e-commerce platform focused on real-world backend security and payment reliability. Alongside the responsive React/Vite storefront, dark/light themes, wishlist, cart, order timeline, and admin console, I hardened the payment pipeline to calculate amounts server-side in paise, verify signatures timing-safely, handle raw-body Razorpay webhooks idempotently, and automatically release expired stock reservations from abandoned unpaid orders. Verified with automated backend/security/outage tests in GitHub Actions and packaged with a non-root multi-stage Dockerfile and Render blueprint.

## Technical Challenges & Solutions

1. **Preventing payment amount manipulation & orphaned payments:**  
   *Problem:* Client-initiated payment before order creation trusted `req.body.amount` and could take payment without creating an order.  
   *Solution:* Switched to an order-first flow where `POST /api/orders` reserves stock and calculates totals in integer paise from MongoDB; `POST /api/payments/create-order` derives the payable amount strictly from the persisted `Order` document.

2. **Abandoned unpaid orders permanently locking stock:**  
   *Problem:* Reserving stock on order creation meant abandoned checkouts could drain inventory.  
   *Solution:* Added `reservationExpiresAt` with an atomic sweeper (`releaseExpiredOrders`) that uses `findOneAndUpdate` to claim expired orders once before restocking, blocks late payment verification (`409`), and flags late capture webhooks as `refund_pending`.

3. **Express 5 compatibility with NoSQL sanitization:**  
   *Problem:* Express 5 exposes `req.query` as a getter, so reassignment throws at runtime.  
   *Solution:* Built a recursive sanitizer that mutates `req.body`, `req.params`, and `req.query` keys in place to strip `$`-prefixed, dotted, and prototype-pollution keys without breaking Express 5.

4. **Idempotent & out-of-order payment webhooks:**  
   *Problem:* Gateways retry webhooks and may deliver `payment.failed` after `payment.captured`.  
   *Solution:* Verified raw-body HMAC signatures before JSON parsing, persisted processed event IDs, ignored duplicate events, and conditioned `payment.failed` updates on `{ paymentStatus: { $in: ["unpaid", "pending"] }, status: "pending" }` so paid or cancelled orders are never downgraded.

## Interview Questions & Answers (Based on Actual Implementation)

**Q: Why do you compute payment totals in paise instead of floating-point rupees?**  
Floating-point arithmetic introduces rounding errors (e.g., `0.1 + 0.2 !== 0.3`). Converting product prices to integer minor units (`Math.round(price * 100)`) ensures exact totals that match Razorpay's integer-paise API contract.

**Q: How do you prevent a user from replaying a valid payment ID across two orders?**  
`Order.razorpayPaymentId` has a unique sparse MongoDB index, and `verifyPayment` checks both order ownership (`{ _id: orderId, user: req.user.id }`) and exact `razorpayOrderId` match. Replaying a `paymentId` on another order triggers a duplicate-key conflict (`409`), while retrying verification for the *same* order returns an idempotent `200 { alreadyPaid: true }`.

**Q: How do you prevent a demoted admin from continuing to use an old JWT?**  
`adminOnly` verifies the JWT role claim first for fast rejection, then re-queries `User.findById(req.user.id).select("role")` in MongoDB before granting access.

**Q: What happens if a payment webhook arrives after a user cancels an order or the reservation expires?**  
The webhook handler never reopens a `cancelled` order (its stock may already have been released to other buyers). Instead, it marks `paymentStatus: "refund_pending"` and records the event ID so operations can issue a refund and reconcile cleanly.

**Q: Why keep `PAYMENT_MODE=mock` blocked in production?**  
`config/env.js` throws at startup (and `paymentController.js` checks at runtime) if `PAYMENT_MODE=mock` while `NODE_ENV=production`, eliminating any risk of accidentally bypassing real payment verification via misconfiguration.

## 2-Minute Live Project Demonstration Script

1. **0:00–0:20 — Problem & Storefront:** Open the home page, toggle light/dark mode, and explain the editorial Shopwise+ design (`React 19 + Vite + Express 5 + MongoDB 8`).
2. **0:20–0:45 — Discovery & Personalization:** Navigate to **Products**, demo search, category filtering, price sorting, product details (live stock count), and Wishlist persistence.
3. **0:45–1:15 — Secure Order-First Checkout:** Sign in, add items to the stock-aware cart, adjust quantities, and walk through checkout — highlighting that totals are computed server-side in integer paise, stock is reserved atomically with a 30-minute expiry sweeper, and `PAYMENT_MODE=disabled|mock|live` blocks mock mode in production and `rzp_live_*` keys unless explicitly enabled.
4. **1:15–1:35 — Order Tracking & AI Assistant:** Show the 4-step order tracking timeline, cancel an order (showing `refund_pending` manual reconciliation note + automatic stock restoration), and ask the AI assistant `"footwear"` to demonstrate catalog-only grounding with demo fallback.
5. **1:35–2:00 — Admin Console, Security & CI:** Open **Admin** (`/admin/orders` & `/admin/catalog`), note DB-backed role re-validation, show `/api/health`, and point to GitHub Actions CI running the automated security/payment regression suite against MongoDB 8.
