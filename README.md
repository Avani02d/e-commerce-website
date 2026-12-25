<div align="center">

![Shopwise+ v2.0.0 Banner](docs/banner.svg)

[![CI](https://github.com/Avani02d/e-commerce-website/actions/workflows/ci.yml/badge.svg)](https://github.com/Avani02d/e-commerce-website/actions)
[![Release](https://img.shields.io/badge/Release-v2.0.0-20211f)](https://github.com/Avani02d/e-commerce-website/releases/tag/v2.0.0)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-shopwise--q9d2.onrender.com-b85c39)](https://shopwise-q9d2.onrender.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22+-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20M0-47A248?logo=mongodb&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Installable-b85c39)

</div>

A security-hardened, installable **Progressive Web App (PWA)** and AI-assisted full-stack e-commerce platform built with **React 19, Vite 8, Express 5, and MongoDB Atlas**.

> **Live Website:** https://shopwise-q9d2.onrender.com  
> **GitHub:** https://github.com/Avani02d/e-commerce-website  
> **Release:** `v2.0.0` · **Docs:** [Architecture](ARCHITECTURE.md) · [Career Portfolio](CAREER_PORTFOLIO.md) · [Interview Prep (80+ Q&As)](INTERVIEW_PREPARATION.md) · [Demo Scripts](DEMO_SCRIPT.md) · [Maintenance Guide](MAINTENANCE_GUIDE.md)  
> **Public Demo Notice:** Online payments (`PAYMENT_MODE=disabled`), live email (`EMAIL_MODE=disabled`), cloud uploads (`IMAGE_STORAGE_MODE=disabled`), and Google OAuth are safely disabled on the public deployment. Simulated COD orders do not charge real money or ship physical goods. *(Render Free sleeps after idle; first cold request takes ~30–60s.)*

---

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

---

## Feature Highlights

- **AI & Discovery:** Hybrid natural-language product search (`hybrid-local`: budget/category parsing, synonyms, Levenshtein typo tolerance), content-based personalized recommendations, recently viewed history with clear control, 2–4 item side-by-side comparison, and a multi-turn catalog-aware AI assistant with prompt-injection guards.
- **Trust, Identity & Promotions:** 1–5 star reviews with admin moderation and strict `Demo order` vs. `Verified purchase` badges; integer-paise coupon & discount engine with atomic concurrency-safe redemption; HS256 JWT auth with DB-backed RBAC and password-reset JWT invalidation (`passwordChangedAt`); Google OAuth / OIDC RS256 JWKS verification (safe authenticated linking, disabled until configured).
- **Business Intelligence & Operations:** Admin analytics dashboard separating live Razorpay revenue from simulated COD, mock, Razorpay test mode, pending online, cancelled, and refund-pending totals; formula-safe CSV exports; in-memory `pdfkit` PDF summaries (`Demonstration Order Summary` disclaimers); durable email outbox with atomic worker claiming; SHA-256 single-use password reset; secure product image management (magic-byte + decoded dimension/pixel validation, multi-image gallery).
- **Commerce & Payment Safety:** Order-first checkout with server-authoritative integer-paise pricing, atomic stock reservation, 30-minute expiry strictly for unpaid online orders (COD orders exempt + open-order cap of `5`), timing-safe HMAC verification, unique `razorpayPaymentId` replay protection, raw-body webhook validation, and explicit `PAYMENT_MODE=disabled|mock|test|live`.
- **Installable PWA:** Web App Manifest, PNG + maskable icons, CSP-clean `offline.html`, update banner, and strict service worker exclusions preventing caching of private APIs, tokens, orders, admin pages, or PDFs.

## High-Level Architecture

```mermaid
flowchart LR
  User["Browser / PWA (React 19 + Vite 8)"] -->|"HTTPS / Same-Origin /api"| Render["Render Web Service (Express 5)"]
  Render -->|"Mongoose 9 (TLS)"| Atlas[("MongoDB Atlas M0 (shopwise-prod)")]
  Render -->|"Disabled in Demo"| RZP["Razorpay (mock / test / live)"]
  Render -->|"Disabled in Demo"| OAuth["Google OIDC JWKS"]
  Render -->|"Disabled in Demo"| Mail["Resend REST Email Outbox"]
  Render -->|"Disabled in Prod"| Cloud["Cloudinary Image Storage"]
  Render -->|"Demo Fallback Active"| AI["OpenAI API"]
```

For all 20 detailed subsystem diagrams (frontend, backend, schemas, auth, search, recommendations, payments, coupons, reservations, outbox, PDF, uploads, PWA, CI/CD), see **[ARCHITECTURE.md](ARCHITECTURE.md)**.

## Verified Quality & Performance (`v2.0.0`)

| Live Page (`https://shopwise-q9d2.onrender.com`, warm) | Preset | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS |
|---|---|---:|---:|---:|---:|---|---|---|---|
| Home (`/`) | Mobile | **94** | **100** | **100** | **100** | 2.4 s | 2.4 s | 0 ms | 0.005 |
| Home (`/`) | Desktop | **99** | **100** | **100** | **100** | 0.8 s | 0.8 s | 0 ms | 0.001 |
| Products (`/products`) | Mobile | **98** | **100** | **100** | **100** | 1.9 s | 1.9 s | 10 ms | **0.001** |
| Product Detail (`/products/:id`) | Mobile | **92** | **100** | **100** | **100** | 1.9 s | 2.8 s | 0 ms | **0.098** |

- **Live Production QA (Playwright):** **16 / 16 PASS** (`0` console errors, `0` page errors, `0` failed requests, `0px` overflow at `375×812`, `768×1024`, `1366×768`, `1920×1080`)
- **Automated Tests (Local & CI):** **56 / 56 PASS** (`8` outage/client + `48` MongoDB integration & security tests)
- **Isolated Browser E2E Suites (Local & CI):** **65 / 65 PASS** across 5 suites (`shopwise` 18, `sprint1` 9, `sprint2` 12, `sprint3` 13, `sprint4` 13)
- **Total Verified Checks:** **137 / 137**
- **Security Audits:** **0** dependency vulnerabilities (`root`, `client`, `server`), **0** leaked secrets, HSTS + strict CSP (`script-src-attr 'none'`)

## Tech Stack

- **Frontend:** React 19, Vite 8 (route-based code splitting), React Router 7, CSS custom properties, PWA (`manifest.webmanifest`, `sw.js`)
- **Backend:** Node.js 22+, Express 5, Mongoose 9, `pdfkit`, Helmet, CORS, `express-rate-limit`, `bcryptjs`, `jsonwebtoken`, `openai`, `razorpay`
- **Testing & Quality:** `node:test`, `playwright-core`, `lighthouse`, GitHub Actions (`ubuntu-latest` + MongoDB 8 service)
- **Cloud:** Render (Free Web Service), MongoDB Atlas (M0 Free), Docker (multi-stage non-root; local daemon currently stopped)

## Local Quick Start & Testing

```powershell
npm ci
npm ci --prefix client
npm ci --prefix server
```

Copy `server/.env.example` → `server/.env` and `client/.env.example` → `client/.env`. Set `MONGO_URI`, a strong `JWT_SECRET` (32+ chars), `PAYMENT_MODE=mock` (and `VITE_ENABLE_PAYMENTS=true` in `client/.env` for local mock checkout).

```powershell
npm --prefix server run seed:products   # Idempotent, non-destructive seed (6 products)
npm run dev                             # http://localhost:5173 + http://localhost:5000
npm run check                           # Code-split Vite build + 29 server syntax checks
npm test                                # DB outage HTTP 503 + client security checks
npm run test:server                     # 48 backend integration & security tests
npm run test:e2e:all                    # 5 isolated Playwright E2E suites (65 checks)
npm run audit:lighthouse                # Fresh Lighthouse audit vs local production build
```

## API Overview

| Domain | Endpoints |
|---|---|
| Health | `GET /api/health` |
| Auth & Reset | `GET /api/auth/providers`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/google`, `POST /api/auth/link/google`, `GET /api/auth/me` |
| Products & Discovery | `GET /api/products`, `GET /api/products/search`, `POST /api/products/compare`, `GET /api/products/:id/similar`, `GET /api/products/:id`, `POST/PUT/DELETE /api/products` (admin) |
| Recommendations | `GET /api/recommendations`, `POST /api/recommendations/views`, `DELETE /api/recommendations/recent` |
| Reviews | `GET/POST /api/products/:productId/reviews`, `PUT/DELETE /api/reviews/:id`, `GET /api/reviews/mine`, `GET /api/reviews/admin`, `PATCH /api/reviews/admin/:id/status` |
| Cart & Coupons | `GET/DELETE /api/cart`, `POST/PUT/DELETE /api/cart/items`, `POST /api/coupons/validate`, `GET/POST/PUT/PATCH /api/coupons/admin` |
| Orders & PDF | `GET/POST /api/orders`, `GET /api/orders/:id`, `GET /api/orders/:id/pdf`, `PATCH /api/orders/:id/cancel`, `GET /api/orders/admin`, `GET /api/orders/admin/:id`, `PATCH /api/orders/admin/:id/status` |
| Payments | `POST /api/payments/create-order`, `POST /api/payments/verify`, `POST /api/payments/webhook` |
| Analytics (Admin) | `GET /api/admin/analytics/{overview,orders,revenue,products,inventory,customers,coupons,reviews,export}` |
| Notifications & Uploads (Admin) | `GET /api/admin/notifications`, `GET /api/admin/notifications/:id/preview`, `POST /api/admin/notifications/:id/retry`, `GET /api/uploads/status`, `POST/PATCH/DELETE /api/uploads/products/:productId/images` |
| AI Assistant | `POST /api/ai` |

## External Integration Status & Known Limitations

| Integration | Status | Notes |
|---|---|---|
| Core Storefront, Auth, Cart, Orders, Reviews, Coupons, Analytics, PDF, PWA | **Verified Live / CI** | Active on https://shopwise-q9d2.onrender.com |
| Razorpay Sandbox (`PAYMENT_MODE=test`) | Pending external credentials | Blocked from `rzp_live_*`; webhook returns `503` |
| Google OAuth / OIDC | Pending external credentials | Backend RS256 JWKS verifier ready; awaits `GOOGLE_CLIENT_ID` |
| Resend Live Email | Pending external credentials | Outbox verified in `disabled`/`preview`; awaits `EMAIL_MODE=live` |
| Cloudinary Image Uploads | Pending external credentials | Dev local verified; prod enforces `disabled` without Cloudinary |
| OpenAI Live Mode | Pending external credentials | Catalog-aware deterministic demo fallback active |
| Local Docker Verification | Blocked locally | Docker Desktop daemon stopped (non-blocking for Render native Node) |

- **Render Free tier:** Sleeps after 15 min idle (~30–60s cold start); Atlas M0 has no automated cloud backups (see [MAINTENANCE_GUIDE.md](MAINTENANCE_GUIDE.md)).
- **Rate limiting:** Single-instance in-memory store resets on restarts (acceptable for portfolio demo; Redis recommended for multi-instance prod).
- **Refunds:** `refund_pending` marks orders for manual reconciliation; automated gateway refunds are not implemented.

## License

MIT License — see [LICENSE](LICENSE).
