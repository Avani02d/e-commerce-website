# Shopwise+ — AI-Assisted E-Commerce Platform

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22+-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20M0-47A248?logo=mongodb&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Installable-b85c39)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)
[![Release](https://img.shields.io/badge/Release-v2.0.0-20211f)](https://github.com/Avani02d/e-commerce-website/releases/tag/v2.0.0)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-shopwise--q9d2.onrender.com-b85c39)](https://shopwise-q9d2.onrender.com)

A security-hardened, installable **PWA** and AI-assisted full-stack e-commerce platform built with **React 19, Vite 8, Express 5, and MongoDB Atlas**, featuring hybrid natural-language search, content-based recommendations, product comparison, reviews & ratings, integer-paise coupons, admin analytics, PDF order summaries, email outbox & password reset, server-authoritative order-first payments, and a catalog-aware AI shopping assistant.

> **Live Demo:** https://shopwise-q9d2.onrender.com  
> **GitHub:** https://github.com/Avani02d/e-commerce-website  
> **Release:** **`v2.0.0`**  
> **Demo Notice:** Online payments (`PAYMENT_MODE=disabled`), live email (`EMAIL_MODE=disabled`), cloud uploads (`IMAGE_STORAGE_MODE=disabled`), and Google OAuth are safely disabled on the public deployment until optional credentials are added. Simulated COD orders do not charge real money or ship physical goods. *(Render Free instances sleep after idle; the first cold request may take ~30–60s.)*

## Live `v2.0.0` Production Screenshots

| Light Storefront | Dark Storefront |
|---|---|
| ![Shopwise+ v2.0 Live Light Home](docs/screenshots/v2/production/01-home-light.png) | ![Shopwise+ v2.0 Live Dark Home](docs/screenshots/v2/production/02-home-dark.png) |

| Natural-Language Search (`hybrid-local`) | Product Comparison |
|---|---|
| ![Live Natural-Language Search](docs/screenshots/v2/production/04-semantic-search.png) | ![Live Product Comparison](docs/screenshots/v2/production/05-compare.png) |

| Product Details & Reviews | AI Assistant |
|---|---|
| ![Live Product Details & Reviews](docs/screenshots/v2/production/06-product-details-reviews.png) | ![Live AI Assistant](docs/screenshots/v2/production/09-ai-assistant.png) |

| Mobile Layout (`375×812`) | Wishlist |
|---|---|
| ![Live Mobile Storefront](docs/screenshots/v2/production/11-mobile-home.png) | ![Live Wishlist](docs/screenshots/v2/production/07-wishlist.png) |

## Architecture

```mermaid
flowchart LR
  User["Browser (React 19 + Vite)"] -->|"HTTPS / Same-Origin /api"| Render["Render Web Service (Express 5)"]
  Render -->|"Mongoose (TLS)"| Atlas[("MongoDB Atlas M0 (shopwise-prod)")]
  Render -->|"HMAC + REST Verify (disabled in demo)"| RZP["Razorpay Gateway / Mock Mode"]
  RZP -->|"Raw-Body Webhook"| Render
  Render -->|"Catalog-Only Grounding"| AI["OpenAI API / Demo Fallback"]
  Sweeper["Reservation Sweeper (Startup + 5m)"] -->|"Expire Online Orders Only"| Atlas
```

## Key Features

- **Storefront:** Responsive light/dark themes, search, category filtering, price/name sorting, wishlist, and stock-aware persistent cart
- **Auth & RBAC:** HS256 JWT authentication, outage-tolerant session checking, and DB-backed admin role re-validation
- **Order-First Checkout & Lifecycle Separation:** Server-calculated totals in integer paise, duplicate-item aggregation, atomic stock reservation, per-user open COD order cap (`5`), order rate limiter (`20/15m`), and 30-minute reservation expiry strictly for unpaid **online** orders (confirmed COD orders never expire)
- **Payments & Webhooks:** Explicit `PAYMENT_MODE=disabled|mock|live` (`disabled` default, `mock` blocked in production, `rzp_live_*` blocked unless `ALLOW_LIVE_PAYMENTS=true`), timing-safe HMAC verification, replay protection, idempotency, and raw-body Razorpay webhook processing
- **Admin Console:** Order metrics, search/filtering, order detail inspection, status transitions, and full catalog CRUD
- **AI Shopping Assistant:** Catalog-aware recommendations grounded only in public product data, with timeouts, rate limits, and automatic demo fallback when `OPENAI_API_KEY` is unset

## Verified Quality & Performance (`v2.0.0`)

| Live Page (`https://shopwise-q9d2.onrender.com`, warm) | Preset | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS |
|---|---|---:|---:|---:|---:|---|---|---|---|
| Home (`/`) | Mobile | **94** | **100** | **100** | **100** | 2.4 s | 2.4 s | 0 ms | 0.005 |
| Home (`/`) | Desktop | **99** | **100** | **100** | **100** | 0.8 s | 0.8 s | 0 ms | 0.001 |
| Products (`/products`) | Mobile | **98** | **100** | **100** | **100** | 1.9 s | 1.9 s | 10 ms | 0.001 |
| Product Detail (`/products/:id`) | Mobile | **92** | **100** | **100** | **100** | 1.9 s | 2.8 s | 0 ms | 0.098 |

- **Live Production QA (Playwright):** **16 / 16 passed**, **0 console errors**, **0 page errors**, **0 failed requests**, **0px** horizontal overflow across `375×812`, `768×1024`, `1366×768`, and `1920×1080`
- **Automated & CI Suites (GitHub Actions green on `70ce82d`):** **56 / 56** automated tests (`8` outage/client + `48` MongoDB integration/security tests) + **65 / 65** isolated Playwright E2E checks across 5 suites (**121 / 121 total**)
- **Security & Audits:** **0** vulnerabilities (`root`, `client`, `server`), **0** leaked secrets, **HSTS**, strict **CSP** (`script-src-attr 'none'`), `nosniff`, `SAMEORIGIN`, private-API-excluded PWA service worker

## Tech Stack

- **Frontend:** React 19, Vite 8, React Router 7, CSS custom properties
- **Backend:** Node.js 22+, Express 5, Mongoose 9, Helmet, CORS, `express-rate-limit`, `bcryptjs`, `jsonwebtoken`
- **Cloud & CI:** Render (Free Web Service), MongoDB Atlas (M0 Free), GitHub Actions (CI with MongoDB 8 service), Docker (multi-stage non-root)

## Local Quick Start

```powershell
npm ci
npm ci --prefix client
npm ci --prefix server
```

Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`. Set `MONGO_URI`, a strong `JWT_SECRET` (32+ chars), and `PAYMENT_MODE=mock` for local checkout testing (with `VITE_ENABLE_PAYMENTS=true` in `client/.env`). Vite proxies `/api` to `http://localhost:5000`.

```powershell
npm --prefix server run seed:products   # Idempotent catalog seed
npm run dev                             # http://localhost:5173 + http://localhost:5000
npm run check                           # Production Vite build + server syntax checks
npm test                                # DB outage (503) + client regression tests
npm run test:server                     # Full backend integration & security suite
```

## API Overview

| Group | Endpoints |
|---|---|
| Health | `GET /api/health` |
| Products | `GET /api/products`, `GET /api/products/:id`, `POST/PUT/DELETE /api/products` (admin) |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Cart | `GET /api/cart`, `POST /api/cart/items`, `PUT/DELETE /api/cart/items/:productId`, `DELETE /api/cart` |
| Orders | `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id`, `PATCH /api/orders/:id/cancel` |
| Admin Orders | `GET /api/orders/admin`, `GET /api/orders/admin/:id`, `PATCH /api/orders/admin/:id/status` |
| Payments | `POST /api/payments/create-order`, `POST /api/payments/verify`, `POST /api/payments/webhook` |
| AI | `POST /api/ai` |

## Known Limitations

- Free Render instances sleep after inactivity (~30–50s cold start on first request).
- Online payments (`PAYMENT_MODE=disabled`) and OpenAI live mode (`OPENAI_API_KEY` unset) are intentionally disabled on the public demo.
- `refund_pending` orders require manual review and gateway reconciliation; automatic refunds are not implemented.

## License

Licensed under the [MIT License](LICENSE).
