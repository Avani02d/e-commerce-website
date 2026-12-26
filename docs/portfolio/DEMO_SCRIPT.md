# Shopwise+ v2.1.0 — Demonstration Scripts

**Live URL:** https://shopwise-plus.vercel.app *(Vercel Hobby `bom1` — `30 ms` edge TTFB, occasional serverless cold start possible)*  
**Important:** Never expose admin credentials, `MONGO_URI`, or personal emails during demos.

---

## 30-Second Elevator Pitch
Shopwise+ is a production-deployed, serverless AI-assisted e-commerce platform and installable PWA running on **Vercel Hobby (`bom1`) + MongoDB Atlas M0** (`$0/month`). Beyond core shopping, I engineered hybrid natural-language search, content-based recommendations, Express 5 serverless hosting with cached MongoDB pooling, atomic TTL-backed distributed rate limiting, server-authoritative order-first payments, aggregation-based admin analytics, in-memory PDF summaries, and a **145-check** CI/E2E/live QA suite — achieving **100 Desktop / 99 Mobile Home / 99 Mobile Catalog / 93 Mobile Detail** live Lighthouse Performance with **100 Accessibility, Best Practices, and SEO**.

## 1-Minute HR Interview Explanation
I built Shopwise+ to demonstrate real-world full-stack and serverless cloud engineering rather than a basic tutorial store. Customers can search naturally (like *"headphones for studying under 2000"*), compare products side-by-side, read reviews, apply server-validated coupons, and install it as a PWA. On the backend, I focused on security and reliability: integer-paise pricing, atomic stock and coupon reservation so concurrent requests can't oversell, MongoDB-backed shared rate limiting across serverless instances, `CRON_SECRET`-protected maintenance sweeps, and automated Playwright E2E tests running inside GitHub Actions on every push.

## 2-Minute Project Demonstration
1. **0:00–0:20 — Live Storefront & PWA:** Open homepage, toggle light/dark mode, mention Vercel Hobby (`bom1`) + Atlas M0 (`$0/month`, `30 ms` TTFB).
2. **0:20–0:45 — Hybrid Search & Compare:** Search `headphones for studying under 2000`, highlight `Mode: hybrid-local`, `Category: Electronics`, `Max ₹2,000`. Add 2 items to Compare tray → show side-by-side table.
3. **0:45–1:15 — Product Details, Reviews & AI Assistant:** Open product details (specs, reviews empty state, honest `Demo order` vs. `Verified purchase` rule). Open AI assistant → ask `gifts under 1500` → click returned product link.
4. **1:15–1:40 — Checkout & Safety:** Show Wishlist, Cart, and Checkout explaining server-authoritative paise math and why `PAYMENT_MODE=disabled` safely keeps live payments off on the public demo.
5. **1:40–2:00 — Quality & Architecture:** Show GitHub repo badges, green CI checks, and `ARCHITECTURE.md` Mermaid diagrams (no admin credentials shown!).

## 5-Minute Technical Interview Explanation
- **Minute 1 — Stack & Bundle:** React 19 + Vite 8 code splitting (10 lazy routes, `ProductDetailsPage` kept eager to cut mobile LCP waterfall), Express 5, Mongoose 9, MongoDB Atlas M0.
- **Minute 2 — Discovery & AI:** Deterministic `hybrid-local` search (`searchService.js`), cold-start-safe recommendations (`ProductView.js`), prompt-injection-guarded multi-turn AI assistant (`aiController.js`).
- **Minute 3 — Commerce & Concurrency:** Order-first flow, integer-paise totals, atomic `$inc` inventory & coupon guards, compensating rollbacks, startup + 5-min online-only expiry sweeper, `refund_pending` reconciliation.
- **Minute 4 — Security & Operations:** HS256 JWT + `passwordChangedAt` invalidation, RS256 Google OIDC JWKS verifier (rotation retry, no email auto-link), durable email outbox with atomic claiming, magic-byte + pixel-dimension image checks, in-memory `pdfkit`, formula-safe CSV.
- **Minute 5 — PWA, CI & Metrics:** Strict SW cache exclusions, CSP-clean `offline.html`, reproducible root `playwright-core`/`lighthouse`, GitHub Actions running 121 automated/E2E checks + 16 live QA checks, live Lighthouse `92–99` Perf / `100` A11y/BP/SEO.

## 10-Minute Detailed Project Walkthrough & Screen Recording Sequence

| Step | Screen | Show & Explain | Live vs. Local |
|---:|---|---|---|
| 1 | Home (Light/Dark) | Editorial design, theme persistence, 6 enriched products, Popular picks | **Live** |
| 2 | Products Search | `headphones for studying under 2000`, `sneekers` typo tolerance, empty suggestions | **Live** |
| 3 | Recommendations | Popular cold-start picks, similar items on product detail, clear history | **Live** |
| 4 | Compare | Select 2–4 products, show grounded specs/pros/cons summary | **Live** |
| 5 | AI Assistant | `gifts under 1500`, follow-up question, clickable link, reset button | **Live** (demo fallback) |
| 6 | Reviews | Star summary, honest `Demo order` vs. `Verified purchase` rule | **Live** (UI); CRUD verified locally/CI |
| 7 | Wishlist & Cart | Save item, adjust quantities, explain stock-aware server sync | **Live** (guest local) |
| 8 | Checkout & Coupon | Coupon validation, server paise total, clear COD demo notice | Verified locally/CI *(no demo orders on prod)* |
| 9 | Order Details & PDF | Timeline, cancel/restock, `Download PDF summary` (`Demonstration Order Summary`) | Verified locally/CI |
| 10 | Admin Analytics | Revenue separation (`Razorpay` vs `COD` vs `mock` vs `razorpay_test`), CSV export | Verified locally/CI *(use local dev screenshot)* |
| 11 | PWA & DevTools | Application → Manifest, Service Worker active, Cache Storage (zero `/api/` URLs!) | **Live** |
| 12 | GitHub & CI | Green PR #1 checks, `v2.0.0` tag, `ARCHITECTURE.md` | **Live** |
