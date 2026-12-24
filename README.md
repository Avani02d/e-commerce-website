# Shopwise+ — AI-Assisted E-Commerce Platform

A security-hardened, full-stack e-commerce web application built with **React 19, Vite, Express 5, and MongoDB/Mongoose**, featuring server-authoritative Razorpay payments (with local mock mode), expiring atomic inventory reservations, a role-protected admin console, and a catalog-aware OpenAI shopping assistant.

> **GitHub:** https://github.com/Avani02d/e-commerce-website  
> **Live Demo:** _Pending deployment (Render Blueprint ready in `render.yaml`)_

## Screenshots

| Light Storefront | Dark Storefront |
|---|---|
| ![Shopwise+ Light Home](docs/screenshots/home-light.png) | ![Shopwise+ Dark Home](docs/screenshots/home-dark.png) |

| Order Tracking Timeline | AI Shopping Assistant |
|---|---|
| ![Order Details Timeline](docs/screenshots/order-details.png) | ![AI Shopping Assistant](docs/screenshots/ai-assistant.png) |

| Admin Orders Dashboard | Mobile Layout (375×812) |
|---|---|
| ![Admin Orders Dashboard](docs/screenshots/admin-orders.png) | ![Mobile Storefront](docs/screenshots/mobile-home.png) |

## Architecture

```mermaid
flowchart LR
  User["Browser (React 19 + Vite)"] -->|"HTTPS / Same-Origin /api"| API["Express 5 API (server/app.js)"]
  API -->|"Mongoose"| DB[("MongoDB 8")]
  API -->|"HMAC Signature + REST Verify"| RZP["Razorpay Gateway / Mock Mode"]
  RZP -->|"Raw-Body Webhook"| API
  API -->|"Catalog-Only Grounding"| AI["OpenAI API / Demo Fallback"]
  Sweeper["Reservation Sweeper"] -->|"Atomic Cancel & Restock"| DB
```

## Key Features

- **Storefront:** Responsive light/dark theme UI, search, category filtering, price/name sorting, wishlist, and stock-aware persistent cart
- **Authentication & RBAC:** HS256 JWT auth, outage-tolerant session checking, and DB-backed admin role re-validation
- **Order-First Secure Checkout:** Server-calculated totals in integer paise, duplicate item aggregation, atomic stock reservation, and automatic 30-minute expiry for abandoned unpaid orders
- **Payments & Webhooks:** Explicit `PAYMENT_MODE=disabled|mock|live` (`disabled` default, `mock` blocked in production, `rzp_live_*` blocked unless `ALLOW_LIVE_PAYMENTS=true`), timing-safe HMAC verification, replay protection, idempotency, and raw-body Razorpay webhook processing (`payment.captured`, `order.paid`, `payment.failed`)
- **Admin Operations:** Metrics summary, order search/filtering, order detail inspection, status transitions, and full catalog CRUD
- **AI Shopping Assistant:** Catalog-aware recommendations grounded only in public product data, with timeouts, rate limits, and demo fallback when `OPENAI_API_KEY` is unset

## Tech Stack

- **Frontend:** React 19, Vite 8, React Router 7, CSS custom properties
- **Backend:** Node.js 22/24, Express 5, Mongoose 9, Helmet, CORS, `express-rate-limit`, `bcryptjs`, `jsonwebtoken`
- **Integrations:** Razorpay SDK, OpenAI SDK
- **DevOps & QA:** MongoDB 8, Docker (multi-stage non-root), Docker Compose, Render, GitHub Actions, `node:test`, Playwright, Lighthouse

## Quality & Performance (Measured)

- **Lighthouse (production build, `127.0.0.1`):** Performance **99**, Accessibility **100**, Best Practices **100**, SEO **100**
- **Automated Tests:** **27 / 27 passed** (19 backend/security/payment/reservation/webhook tests, 3 DB outage HTTP 503 tests, 5 client regression tests) + reproducible Playwright E2E suite (`e2e/shopwise.e2e.mjs`)
- **Dependency Audits:** **0 vulnerabilities** across root, `client/`, and `server/`

## Local Quick Start

```powershell
npm ci
npm ci --prefix client
npm ci --prefix server
```

Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`. Set `MONGO_URI`, a strong `JWT_SECRET` (32+ chars), and `PAYMENT_MODE=mock` for local checkout testing (with `VITE_ENABLE_PAYMENTS=true` in `client/.env`). Vite proxies `/api` to `http://localhost:5000` automatically in development.

```powershell
# Optional if you prefer Docker instead of a local MongoDB service
docker compose up -d mongo

# Idempotent product seeding (safe to re-run)
npm --prefix server run seed:products

# Run frontend (http://localhost:5173) and API (http://localhost:5000)
npm run dev
```

## Testing & Verification

```powershell
npm run check          # Production Vite build + server syntax checks
npm test               # DB outage (HTTP 503) + client security/build checks
npm run test:server    # Full backend integration, payment, webhook & reservation tests
```

## Security Highlights

- Order-first server-side amount calculation in integer paise (client-supplied amounts ignored)
- Timing-safe HMAC verification, unique `razorpayPaymentId` index against replay, and idempotent duplicate handling
- Abandoned unpaid order sweeper (`server/services/reservationService.js`) with atomic `findOneAndUpdate` claiming and late-webhook `refund_pending` flagging
- `PAYMENT_MODE=mock` strictly rejected at startup and runtime when `NODE_ENV=production`
- Helmet CSP tuned for Razorpay, strict CORS allowlist, Express 5-compatible NoSQL/prototype sanitizer, route-specific rate limiters, and fail-closed HTTP `503` DB outage responses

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

## Deployment (Render)

1. Push the repository to GitHub and verify GitHub Actions CI passes.
2. Create a Web Service / Blueprint on Render from `render.yaml`.
3. Add secrets in Render: `MONGO_URI` (MongoDB Atlas), `CLIENT_URL` (your Render URL), and optionally `OPENAI_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
4. Run `npm --prefix server run seed:products` once against Atlas and promote your admin account via `npm --prefix server run make:admin -- <email>`.
5. Keep `VITE_ENABLE_PAYMENTS=false` until Razorpay test-mode checkout and webhook verification succeed.

See [SETUP.md](SETUP.md) for detailed configuration steps and [PORTFOLIO.md](PORTFOLIO.md) for resume bullets and architecture Q&A.

## Future Enhancements

- Razorpay live/test end-to-end verification with hosted webhook endpoint
- Real product photography via CDN / object storage
- Automated refund initiation API integration for `refund_pending` orders
- Email notifications for order placement, shipping updates, and cancellation

## License

Licensed under the [MIT License](LICENSE).
