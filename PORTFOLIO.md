# Shopwise+ — Portfolio, Resume & Interview Guide

**GitHub:** https://github.com/Avani02d/e-commerce-website  
**Live Website:** https://shopwise-q9d2.onrender.com  
**Release:** `v1.0.0` · **License:** MIT

## 30-Second Project Introduction

Shopwise+ is a full-stack, AI-assisted e-commerce platform I built with React 19, Vite, Express 5, and MongoDB 8. Beyond core shopping, cart, wishlist, order tracking, and admin workflows, I focused heavily on production engineering: server-authoritative order-first payments, raw-body Razorpay webhook verification, atomic stock reservation with automatic expiry for abandoned online checkouts, strict separation between COD and online orders, a catalog-grounded AI assistant fallback, and automated security/E2E tests in CI.

## Resume-Ready Project Description

**Shopwise+ — AI-Assisted Full-Stack E-Commerce Platform**  
*React 19, Vite, Node.js, Express 5, MongoDB, Mongoose, JWT, Razorpay, OpenAI, Docker, GitHub Actions, Playwright*  
GitHub: `https://github.com/Avani02d/e-commerce-website` · Live Demo: `https://shopwise-q9d2.onrender.com`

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
> Live Demo: https://shopwise-q9d2.onrender.com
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
