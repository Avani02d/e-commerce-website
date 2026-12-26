<a id="top"></a>

<div align="center">

![Shopwise+ Banner](docs/banner.svg)

# Shopwise+

**Intelligent Shopping. Seamless Commerce.**

An intelligent, secure, and cloud-deployed e-commerce platform combining modern full-stack engineering with AI-assisted product discovery, personalized recommendations, and advanced business analytics.

<p>
  <a href="https://github.com/Avani02d/e-commerce-website/releases/tag/v2.1.0"><img src="https://img.shields.io/badge/Version-v2.1.0-20211f?style=flat-square" alt="Version v2.1.0" /></a>
  <a href="https://github.com/Avani02d/e-commerce-website/actions/workflows/ci.yml"><img src="https://github.com/Avani02d/e-commerce-website/actions/workflows/ci.yml/badge.svg" alt="GitHub Actions CI" /></a>
  <a href="https://shopwise-plus.vercel.app"><img src="https://img.shields.io/badge/Live%20Demo-Online-b85c39?style=flat-square" alt="Live Demo" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-5d807f?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/PWA-Installable-20211f?style=flat-square" alt="Installable PWA" />
</p>

<p>
  <img src="https://img.shields.io/badge/React-19.3-20232a?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19.3" />
  <img src="https://img.shields.io/badge/Vite-8.4-20232a?style=flat-square&logo=vite&logoColor=646CFF" alt="Vite 8.4" />
  <img src="https://img.shields.io/badge/JavaScript-ESM-20232a?style=flat-square&logo=javascript&logoColor=F7DF1E" alt="JavaScript ESM" />
  <img src="https://img.shields.io/badge/Node.js-22+-20232a?style=flat-square&logo=node.js&logoColor=339933" alt="Node.js 22+" />
  <img src="https://img.shields.io/badge/Express-5.3-20232a?style=flat-square&logo=express&logoColor=white" alt="Express 5.3" />
  <img src="https://img.shields.io/badge/MongoDB-Atlas%20M0-20232a?style=flat-square&logo=mongodb&logoColor=47A248" alt="MongoDB Atlas M0" />
  <img src="https://img.shields.io/badge/Playwright-1.66-20232a?style=flat-square&logo=playwright&logoColor=45ba4b" alt="Playwright 1.66" />
  <img src="https://img.shields.io/badge/GitHub%20Actions-CI-20232a?style=flat-square&logo=githubactions&logoColor=2088FF" alt="GitHub Actions" />
  <img src="https://img.shields.io/badge/Vercel-Hobby%20(bom1)-20232a?style=flat-square&logo=vercel&logoColor=white" alt="Vercel Hobby bom1" />
</p>

<p>
  <a href="https://shopwise-plus.vercel.app"><strong>Live Demo</strong></a> ·
  <a href="#feature-highlights">Features</a> ·
  <a href="#system-architecture">Architecture</a> ·
  <a href="#getting-started">Getting Started</a> ·
  <a href="#documentation-hub">Documentation</a> ·
  <a href="https://github.com/Avani02d/e-commerce-website/issues/new">Report a Bug</a>
</p>

</div>

> **Public Demo Notice:** Online payments (`PAYMENT_MODE=disabled`), live email delivery (`EMAIL_MODE=disabled`), cloud image uploads (`IMAGE_STORAGE_MODE=disabled`), Google OAuth, and paid OpenAI calls are intentionally disabled on the public deployment. Demonstration COD orders do not collect real money or ship physical goods. Hosted on **Vercel Hobby (`bom1` Mumbai)** with **MongoDB Atlas M0** (`$0/month`); occasional serverless cold starts may occur after idle periods.

---

<details>
<summary><strong>Table of Contents</strong></summary>

- [Project Overview](#project-overview)
- [Key Achievements (v2.0.0 Verification)](#key-achievements-v200-verification)
- [Screenshot Showcase](#screenshot-showcase)
- [Feature Highlights](#feature-highlights)
- [System Architecture](#system-architecture)
- [Technology Stack](#technology-stack)
- [AI and Intelligent Features](#ai-and-intelligent-features)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Project Structure](#project-structure)
- [API Overview](#api-overview)
- [Security Architecture](#security-architecture)
- [Testing and Performance](#testing-and-performance)
- [Deployment](#deployment)
- [External Integration Status](#external-integration-status)
- [Documentation Hub](#documentation-hub)
- [Known Limitations](#known-limitations)
- [Future Enhancements](#future-enhancements)
- [Author](#author)
- [License](#license)

</details>

---

## Project Overview

Conventional demo storefronts rarely go beyond basic CRUD listings and insecure client-side totals. **Shopwise+** was engineered to address that gap by combining intuitive, AI-assisted product discovery with production-grade commerce safety, concurrency controls, and operational intelligence.

Shoppers can search using everyday language (such as *"headphones for studying under ₹2,000"*), receive content-based recommendations, compare items side-by-side, read reviews, apply server-validated coupons, and install the storefront as a Progressive Web App. Behind the scenes, an Express 5 API and MongoDB Atlas database enforce server-authoritative integer-paise pricing, atomic stock and coupon reservations, role-protected analytics, in-memory PDF order summaries, and automated CI/CD verification.

---

## Key Achievements (v2.0.0 Verification)

The metrics below are **v2.0.0 release verification results** (not continuously polling live counters). Lighthouse measurements were collected on a **warm Render Free instance**.

| Verification Area | v2.0.0 Result |
|---|---|
| **Total Passing QA Checks** | **145 / 145** (`63` automated + `65` isolated Playwright E2E + `17` live Vercel QA) |
| **Desktop Homepage Lighthouse** | **100** Performance · **100** Accessibility · **100** Best Practices · **100** SEO (`30 ms` TTFB) |
| **Mobile Catalog Lighthouse** | **99** Performance · **100** Accessibility · **100** Best Practices · **100** SEO (`CLS 0`) |
| **Dependency Vulnerabilities** | **0 reported** across root, `client`, and `server` (`npm audit --omit=dev`) |
| **Architecture & Visual Docs** | **20** Mermaid diagrams ([ARCHITECTURE.md](ARCHITECTURE.md)) · **12** live Vercel screenshots |

---

## Screenshot Showcase

All screenshots below were captured directly from the live production deployment at [shopwise-plus.vercel.app](https://shopwise-plus.vercel.app) *(historical Render `v2.0.0` screenshots remain archived under `docs/screenshots/v2/production/`)*.

| Homepage — Light Mode | Homepage — Dark Mode |
|---|---|
| <img src="docs/screenshots/vercel/production/01-home-light.png" alt="Shopwise+ live homepage in light mode on Vercel" width="100%" /> | <img src="docs/screenshots/vercel/production/02-home-dark.png" alt="Shopwise+ live homepage in dark mode on Vercel" width="100%" /> |

| Natural-Language Search (`hybrid-local`) | Product Comparison |
|---|---|
| <img src="docs/screenshots/vercel/production/04-semantic-search.png" alt="Natural-language search parsing category and budget filter" width="100%" /> | <img src="docs/screenshots/vercel/production/06-compare.png" alt="Side-by-side product comparison page" width="100%" /> |

| Product Details & Reviews | AI Shopping Assistant |
|---|---|
| <img src="docs/screenshots/vercel/production/05-product-details-reviews.png" alt="Product details with specs, gallery, and reviews section" width="100%" /> | <img src="docs/screenshots/vercel/production/07-ai-assistant.png" alt="Catalog-aware AI shopping assistant widget" width="100%" /> |

<details>
<summary><strong>View additional production screenshots (Catalog, Wishlist, Cart, Login, Offline PWA, Mobile)</strong></summary>

| Product Catalog | Mobile Storefront (`375×812`) |
|---|---|
| <img src="docs/screenshots/vercel/production/03-products.png" alt="Product catalog with filters and sorting" width="100%" /> | <img src="docs/screenshots/vercel/production/12-mobile-home.png" alt="Mobile responsive homepage at 375x812" width="100%" /> |

| Wishlist | Shopping Cart |
|---|---|
| <img src="docs/screenshots/vercel/production/09-wishlist.png" alt="Saved wishlist products" width="100%" /> | <img src="docs/screenshots/vercel/production/10-cart.png" alt="Stock-aware shopping cart" width="100%" /> |

| Sign-In & Google OAuth Fallback | PWA Offline Fallback |
|---|---|
| <img src="docs/screenshots/vercel/production/08-login-oauth.png" alt="Account sign-in screen with graceful Google OAuth fallback" width="100%" /> | <img src="docs/screenshots/vercel/production/11-pwa-offline.png" alt="CSP-clean PWA offline fallback screen" width="100%" /> |

</details>

---

## Feature Highlights

### Intelligent Shopping *(Active on Live Demo)*
- **Hybrid Natural-Language Search:** Understands intent, category, budget bounds, synonyms, and typos (`"sneekers"`, `"headphones under 2000"`) over live catalog data.
- **Personalized Recommendations:** Serves content-based suggestions using browsing, cart, and purchase signals, with honest popularity-based cold-start picks.
- **Recently Viewed History:** Tracks viewed items privately per signed-in user (or locally for guests) with a one-click clear control.
- **Product Comparison:** Compares 2–4 products side by side with real specifications, features, ratings, pros/cons, and value summaries.
- **Multi-Turn AI Assistant:** Guides discovery and gifting queries using public catalog data only, with prompt-injection guards and clickable product links. *(OpenAI live mode is optional; deterministic fallback is active.)*

### Customer Experience *(Active on Live Demo; authenticated mutations verified locally & in CI)*
- **Accounts & Themes:** Registration, sign-in, persistent sessions, responsive light/dark modes, and accessible focus/reduced-motion support.
- **Catalog & Discovery:** Category filters, price/name sorting, multi-image product gallery, stock indicators, and loading skeletons.
- **Reviews & Ratings:** 1–5 star ratings, written reviews, sorting/filtering, edit/delete ownership, and honest **`Demo order`** vs. **`Verified purchase`** badges.
- **Wishlist, Cart & Coupons:** Persistent wishlists, stock-aware cart sync, and server-validated percentage/fixed coupons with min-order and category rules.
- **Orders & PDF Summaries:** Demonstration COD checkout, order history, tracking timeline, cancellation with single-use restocking, and downloadable in-memory PDF order summaries clearly labeled for demonstration use.

### Business Management *(Verified locally & in CI; role-protected)*
- **Admin Analytics Dashboard:** MongoDB aggregations strictly separating live captured Razorpay revenue from simulated COD, mock, `razorpay_test`, pending online, cancelled, and refund-pending totals, with date presets and pure SVG/CSS charts.
- **CSV Report Exports:** Downloadable orders, products, and coupon reports with spreadsheet formula-injection neutralization.
- **Catalog, Order & Moderation Consoles:** Full CRUD, inventory alerts, order transitions, coupon lifecycle management, and review moderation.
- **Notification Outbox & Image Management:** Durable email outbox with preview/retry UI *(live Resend delivery disabled until configured)* and secure admin image upload manager *(Cloudinary adapter disabled in prod until configured)*.

### Security & Reliability
- HS256 JWT authentication with DB-backed admin role re-validation and immediate session invalidation after password reset (`passwordChangedAt`).
- Server-authoritative integer-paise pricing, atomic inventory updates, online-only 30-minute reservation expiry, and concurrency-safe coupon redemption.
- Timing-safe HMAC payment verification, raw-body webhook validation, unique `razorpayPaymentId` replay protection, and explicit `PAYMENT_MODE=disabled|mock|test|live`.
- Helmet CSP (`script-src-attr 'none'`), HSTS, strict CORS, in-place Express 5 NoSQL sanitization, route-specific rate limiting, magic-byte + pixel-dimension image validation, and HTTP `503` DB outage handling.

### Progressive Web App *(Active on Live Demo)*
- Installable web app manifest with standard and maskable PNG icons (`192×192`, `512×512`, Apple touch icon).
- Branded, CSP-clean offline fallback (`offline.html`), offline status indicator, and refresh-to-update prompt.
- Strict service-worker exclusions preventing caching of private APIs, tokens, orders, admin routes, uploads, checkout, reset links, or PDFs.

---

## System Architecture

```mermaid
flowchart TB
  subgraph Clients["Clients"]
    Customer["Customer / Mobile PWA"]
    Admin["Administrator"]
  end

  subgraph Edge["Cloud Hosting (Vercel Hobby — Global CDN + bom1 Mumbai Function)"]
    FE["React 19 + Vite 8 Static SPA (client/dist)"]
    API["Express 5 Serverless Handler (api/index.js)"]
    Auth["JWT / DB RBAC + Mongo Rate Limiter"]
    AI["Hybrid Search · Recommendations · AI Assistant"]
    Comm["Orders · Coupons · Reservations · PDF · Outbox · Cron"]
  end

  subgraph Data["Persistence"]
    Atlas[("MongoDB Atlas M0 (shopwise-prod)")]
  end

  subgraph Optional["Optional External Providers (Disabled on Demo)"]
    RZP["Razorpay (mock / test / live)"]
    Google["Google OIDC JWKS"]
    Resend["Resend REST Email"]
    Cloud["Cloudinary Storage"]
    OpenAI["OpenAI API"]
  end

  Customer -->|"HTTPS"| FE
  Admin -->|"HTTPS"| FE
  FE -->|"Same-Origin /api"| API
  API --> Auth --> Comm
  API --> AI
  Comm -->|"Mongoose 9 (TLS)"| Atlas
  AI -->|"Catalog Queries"| Atlas
  Comm -.->|"503 Disabled"| RZP
  Auth -.->|"Unconfigured"| Google
  Comm -.->|"EMAIL_MODE=disabled"| Resend
  Comm -.->|"IMAGE_STORAGE_MODE=disabled"| Cloud
  AI -.->|"Demo Fallback Active"| OpenAI
```

> See **[ARCHITECTURE.md](ARCHITECTURE.md)** for all **20 detailed Mermaid diagrams** covering frontend providers, backend layers, MongoDB schemas, auth, OAuth, payments, coupons, reservations, outbox, PDF, uploads, PWA caching, and CI/CD.

---

## Technology Stack

| Layer | Technologies | Purpose |
|---|---|---|
| **Frontend** | React `19.3`, Vite `8.4`, React Router `7.18`, CSS Custom Properties | Responsive editorial storefront, dark/light themes, and route-based code splitting |
| **Backend** | Node.js `22+`, Express `5.3`, ES Modules | REST API, static SPA serving, middleware pipeline, and background sweepers |
| **Database** | MongoDB Atlas M0, Mongoose `9.13` | Additive schemas, unique/TTL indexes, atomic updates, and analytics aggregations |
| **Authentication** | `bcryptjs`, `jsonwebtoken`, Node `crypto` (RS256 JWKS) | Password hashing, HS256 JWT sessions, password-reset invalidation, and OIDC verifier |
| **AI & Discovery** | Custom deterministic engines, optional `openai` SDK | Hybrid-local search, content-based recommendations, comparison, and demo chat fallback |
| **Payments** | `razorpay` SDK, Node `crypto` HMAC | Server-authoritative payment creation, timing-safe verification, and raw-body webhooks |
| **Documents & Media** | `pdfkit` `0.21`, pure-JS image header parser, optional Cloudinary REST | In-memory PDF summaries, formula-safe CSV exports, and validated image uploads |
| **Security** | Helmet `8.3`, CORS, `express-rate-limit` `8.7` | CSP, HSTS, strict origin control, route rate limits, and NoSQL sanitization |
| **PWA** | Web App Manifest, Service Worker (`sw.js`), `offline.html` | Installability, versioned static caching, update alerts, and safe offline fallback |
| **Testing & QA** | `node:test`, `playwright-core` `1.66`, `lighthouse` `13.9` | Unit, DB outage, MongoDB integration, isolated browser E2E, and performance audits |
| **Cloud & CI/CD** | Vercel Hobby (`bom1`), MongoDB Atlas M0, GitHub Actions (`ubuntu-latest`) | Edge CDN + Express serverless function, daily Hobby cron, CI with MongoDB 8 & Playwright |

---

## AI and Intelligent Features

```mermaid
flowchart LR
  Input["User Query or Chat Message"] --> Parse["Normalize + Extract Budget / Category / Intent"]
  Parse --> Match["Synonyms + Levenshtein Fuzzy Ranking"]
  Match --> Ground["Read Real Public MongoDB Catalog Only"]
  Ground --> Output["Ranked Products · Grounded Comparison · Clickable Links"]
```

- **Hybrid Natural-Language Search (`hybrid-local`):** Normalizes queries, detects categories and price bounds (`under ₹2,000`, `affordable`), expands concept synonyms, applies Levenshtein/bigram typo tolerance, and returns ranked matches with transparent `matchReasons` plus empty-state suggestions. *This is deterministic hybrid local search — not vector/embedding search.*
- **Personalized Recommendations:** Scores candidate products by category, tag, token overlap, and price proximity using the caller's own view, cart, and order history; falls back to real catalog popularity (`stock`, `viewCount`, `soldCount`) for cold-start visitors.
- **Product Comparison:** Generates deterministic, catalog-grounded attribute comparisons and value assessments for 2–4 products with zero fabricated specs.
- **Shopping Assistant:** Validates multi-turn history strictly to `user`/`assistant` roles, shares only public product fields with OpenAI when `OPENAI_API_KEY` is configured, resists prompt injection, and runs its deterministic catalog-aware fallback on the public deployment.

---

## Getting Started

> **Safety Note:** Always use a **separate local MongoDB database** (`mongodb://127.0.0.1:27017/shopwise`) for development. Never point local tests or dev servers at the production Atlas cluster.

### Prerequisites
- **Node.js `>= 22`** and `npm`
- **MongoDB** (local service or Docker Compose via `docker compose up -d mongo`)
- **Git**

### 1. Clone and Install Dependencies
```powershell
git clone https://github.com/Avani02d/e-commerce-website.git
cd e-commerce-website
npm ci
npm ci --prefix client
npm ci --prefix server
```

### 2. Configure Environment Files
**Windows PowerShell:**
```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```
**macOS / Linux:**
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Set `MONGO_URI=mongodb://127.0.0.1:27017/shopwise`, a cryptographically random `JWT_SECRET` (32+ chars), `PAYMENT_MODE=mock`, and `IMAGE_STORAGE_MODE=local` in `server/.env`. Set `VITE_ENABLE_PAYMENTS=true` in `client/.env` if testing local mock checkout.

### 3. Seed the Local Catalog & Start Dev Servers
```powershell
npm --prefix server run seed:products   # Idempotent: inserts 6 demo products
npm run dev                             # Frontend :5173 + Backend :5000
```
- **Frontend:** `http://localhost:5173` (Vite proxies `/api` to `:5000`)
- **Backend API:** `http://localhost:5000/api/health`
- **Optional Admin Promotion (local dev user):** `npm --prefix server run make:admin -- your-email@example.com`

### 4. Production Build Check
```powershell
npm run check                           # Builds client/dist & syntax-checks 29 server modules
```

---

## Environment Configuration

Templates live in [server/.env.example](server/.env.example) and [client/.env.example](client/.env.example).

| Variable | Required | Safe Dev Example | Purpose |
|---|---|---|---|
| `PORT` | No | `5000` | Express server port (`10000` on Render) |
| `NODE_ENV` | Yes | `development` | Blocks `mock` payments & `local` uploads in `production` |
| `MONGO_URI` | Yes | `mongodb://127.0.0.1:27017/shopwise` | MongoDB connection string (separate prod DB in Render) |
| `JWT_SECRET` | Yes | `<32+-char-random-secret>` | HS256 JWT signing secret |
| `CLIENT_URL` | Yes (prod) | `http://localhost:5173` | Allowed CORS origin & trusted password-reset base URL |
| `PAYMENT_MODE` | Yes | `mock` *(prod: `disabled`)* | `disabled`, `mock`, `test` (`rzp_test_*` only), or `live` |
| `ALLOW_LIVE_PAYMENTS` | No | `false` | Blocks `rzp_live_*` keys unless explicitly `"true"` |
| `RAZORPAY_KEY_ID` / `SECRET` / `WEBHOOK_SECRET` | Optional | *(empty)* | Razorpay sandbox or live credentials |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | Optional | *(empty)* / `gpt-4.1-mini` | Enables live OpenAI chat (demo fallback if unset) |
| `GOOGLE_CLIENT_ID` | Optional | *(empty)* | Enables backend RS256 Google Sign-In verification |
| `EMAIL_MODE` | No | `preview` *(prod: `disabled`)* | `disabled`, `preview` (outbox), or `live` (Resend) |
| `EMAIL_PROVIDER` / `EMAIL_API_KEY` / `EMAIL_FROM` | Optional | `resend` / *(empty)* | Resend REST delivery credentials |
| `IMAGE_STORAGE_MODE` | No | `local` *(prod: `disabled`)* | `local` (dev only), `cloudinary`, or `disabled` |
| `CLOUDINARY_CLOUD_NAME` / `API_KEY` / `API_SECRET` | Optional | *(empty)* | Persistent cloud product image uploads |
| `VITE_ENABLE_PAYMENTS` | Frontend | `true` *(prod: `false`)* | Build-time flag enabling checkout payment button |

---

## Project Structure

```text
e-commerce-website/
├── .github/workflows/ci.yml      # GitHub Actions CI (build, unit, MongoDB tests, 5 E2E suites, audits)
├── client/
│   ├── index.html                # Meta tags, manifest link, preconnected Google Fonts
│   ├── public/                   # manifest.webmanifest, sw.js, offline.html, robots.txt, PNG icons
│   └── src/
│       ├── components/           # Admin* consoles, Chatbot, ComparePage, ReviewSection, PwaManager, etc.
│       ├── context/              # Auth, Cart, Compare, Theme, Wishlist providers
│       ├── services/             # api.js, razorpay.js
│       ├── App.jsx               # Routes (code-split secondary/admin chunks) & storefront pages
│       ├── main.jsx              # Root mount & ErrorBoundary
│       └── styles.css            # Warm editorial light/dark theme & responsive layout
├── server/
│   ├── config/                   # db.js, env.js (strict startup validation)
│   ├── controllers/              # 13 REST controllers (auth, products, orders, payments, analytics, etc.)
│   ├── middleware/               # auth, admin (DB-backed), database (503), error, sanitize (Express 5)
│   ├── models/                   # 10 Mongoose schemas (User, Product, Order, Review, Coupon, Notification, ...)
│   ├── routes/                   # 13 modular Express routers
│   ├── scripts/                  # seedProducts.js (idempotent), promoteAdmin.js
│   ├── services/                 # search, recommendation, comparison, coupon, reservation, invoice, email, imageStorage, googleAuth
│   ├── templates/email/          # HTML & plain-text notification templates
│   ├── tests/                    # api, db-outage, v2-sprint1..4 integration suites
│   ├── app.js                    # Decoupled Express factory createApp()
│   └── server.js                 # Startup validation, DB connect, background sweepers, graceful shutdown
├── e2e/                          # run-isolated.mjs, lighthouse.mjs, shopwise + sprint1..4 E2E suites
├── docs/                         # banner.svg and verified production/local screenshots
├── render.yaml                   # Render Free blueprint with production-safe defaults
└── package.json                  # Monorepo orchestration scripts
```

---

## API Overview

Full request/response notes and rate limits live in **[API_REFERENCE.md](API_REFERENCE.md)**.

| Category | Representative Endpoints | Auth |
|---|---|---|
| **Health** | `GET /api/health` | Public |
| **Authentication** | `GET /api/auth/providers`, `POST /api/auth/{register,login,forgot-password,reset-password,google,link/google}`, `GET /api/auth/me` | Public / User |
| **Products & Search** | `GET /api/products`, `GET /api/products/search`, `POST /api/products/compare`, `GET /api/products/:id/similar`, `POST/PUT/DELETE /api/products` | Public / Admin |
| **Recommendations** | `GET /api/recommendations`, `POST /api/recommendations/views`, `DELETE /api/recommendations/recent` | Optional / User |
| **Reviews** | `GET/POST /api/products/:productId/reviews`, `PUT/DELETE /api/reviews/:id`, `PATCH /api/reviews/admin/:id/status` | Public / User / Admin |
| **Cart & Coupons** | `GET/DELETE /api/cart`, `POST/PUT/DELETE /api/cart/items`, `POST /api/coupons/validate`, `GET/POST/PUT/PATCH /api/coupons/admin` | User / Admin |
| **Orders & PDF** | `GET/POST /api/orders`, `GET /api/orders/:id`, `GET /api/orders/:id/pdf`, `PATCH /api/orders/:id/cancel`, `PATCH /api/orders/admin/:id/status` | Owner / Admin |
| **Payments** | `POST /api/payments/{create-order,verify,webhook}` | User / HMAC |
| **Analytics & Ops** | `GET /api/admin/analytics/{overview,orders,products,customers,coupons,reviews,export}`, `/api/admin/notifications`, `/api/uploads/*` | Admin |
| **AI Assistant** | `POST /api/ai` | Public |

---

## Security Architecture

- **Auth & RBAC:** `bcryptjs` (cost 12), explicit `HS256` JWT verification, DB-backed role re-check on every admin route, and `passwordChangedAt` invalidation after password reset.
- **Commerce Integrity:** Server-authoritative integer-paise totals, atomic stock & coupon updates with compensating rollbacks, online-only reservation expiry (`30m`), COD cap (`5`), timing-safe HMAC checks, raw-body webhooks, and unique `razorpayPaymentId` replay protection.
- **Input, Media & Docs:** Helmet CSP (`script-src-attr 'none'`), HSTS, strict CORS, in-place Express 5 NoSQL sanitization, rate limits on sensitive routes, magic-byte + pure-JS pixel-dimension upload validation (`<= 6000×6000`, `<= 25 MP`), Cloudinary namespace regex guard, private PDF `Cache-Control: no-store`, and CSV formula-injection neutralization.
- **PWA Privacy:** Service worker bypasses all mutations, `/api/`, `/admin`, `/orders`, `/checkout`, `/reset-password`, `/uploads/`, `token=`/`code=` URLs, PDFs, CSVs, and JSON responses.

Read the full assessment in **[V2_SECURITY_REPORT.md](V2_SECURITY_REPORT.md)**. *Note: security hardening significantly reduces common risks, though no web application can be guaranteed completely immune to every possible vulnerability.*

---

## Testing and Performance

### Reproducible Commands (verified in `package.json`)
```powershell
npm run check               # Vite production build + 29 server module syntax checks
npm test                    # DB outage (HTTP 503) + client security checks (8 tests)
npm run test:server         # MongoDB integration & security suites (48 tests)
npm run test:e2e:all        # 5 isolated Playwright E2E suites (65 checks, temp DB)
npm run audit:lighthouse    # Local production-build Lighthouse audit (mobile + desktop)
```

### Verification Breakdown (Post-Vercel Migration)
- **Automated Tests (Local & CI):** **63 / 63 PASS** (`8` outage/client + `55` backend integration/security including `7` Vercel serverless tests)
- **Browser E2E Suites (Local & CI):** **65 / 65 PASS** (`shopwise` 18, `sprint1` 9, `sprint2` 12, `sprint3` 13, `sprint4` 13)
- **Live Production QA (`https://shopwise-plus.vercel.app`):** **17 / 17 PASS** (`0` console/page/unexpected network errors, `0px` overflow at `375`, `768`, `1366`, `1920`)
- **Dependency Audits:** **0 vulnerabilities** (`npm audit --omit=dev` on root, `client`, `server`)

### Live Production Lighthouse Comparison (Vercel Hobby vs. Historical Render Free)

| Page | Preset | Vercel Perf | Render Perf *(Historical)* | A11y / BP / SEO | Vercel LCP | Vercel CLS | Vercel TTFB |
|---|---|---:|---:|---|---:|---:|---:|
| Homepage (`/`) | Mobile | **99** | 94 | **100 / 100 / 100** | 1.7 s | 0.005 | 30 ms |
| Homepage (`/`) | Desktop | **100** | 99 | **100 / 100 / 100** | 0.6 s | 0.002 | 30 ms |
| Products (`/products`) | Mobile | **99** | 98 | **100 / 100 / 100** | 1.7 s | **0** | 30 ms |
| Product Detail (`/products/:id`) | Mobile | **93** | 92 | **100 / 100 / 100** | 2.7 s | 0.099 | 30 ms |

---

## Deployment

Shopwise+ runs as a **single Vercel Hobby project** ([vercel.json](vercel.json)): static Vite output served from the global Edge CDN (`30 ms` root TTFB) and the Express 5 API deployed as a Node.js Function in **`bom1` (Mumbai)** (`api/index.js`) backed by **MongoDB Atlas M0 Free** (`shopwise-prod`). **GitHub Actions** ([ci.yml](.github/workflows/ci.yml)) runs clean installs, builds, MongoDB tests, 5 isolated Playwright E2E suites, secret scans, and audits on every push and PR.

- **Live URL:** https://shopwise-plus.vercel.app
- **Health Check:** `GET /api/health` (`runtime: "vercel-serverless"`, `database: "connected"`, `152–263 ms` TTFB)
- **Rollback Host:** Render Free service (`https://shopwise-q9d2.onrender.com`) preserved as standby rollback pending explicit decommissioning approval
- **Total Hosting Cost:** **$0/month** *(Vercel Hobby + MongoDB Atlas M0 Free)*
- **Guides:** [VERCEL_MIGRATION_REPORT.md](VERCEL_MIGRATION_REPORT.md) · [VERCEL_DEPLOYMENT_GUIDE.md](VERCEL_DEPLOYMENT_GUIDE.md) · [VERCEL_ROLLBACK_GUIDE.md](VERCEL_ROLLBACK_GUIDE.md) · [MAINTENANCE_GUIDE.md](MAINTENANCE_GUIDE.md)

---

## External Integration Status

| Component | Status | Notes |
|---|---|---|
| MongoDB Atlas (`shopwise-prod`) | **Active** | Connected live from Vercel `bom1` with 6 enriched catalog products |
| Vercel Hobby (`shopwise-plus`) | **Active** | Edge CDN + Express 5 serverless function (`maxDuration: 30`) |
| Shared MongoDB Rate Limiter | **Active** | Atomic `RateLimitCounter` TTL collection across instances |
| Daily Maintenance Cron (`0 3 * * *`) | **Active** | Protected by `CRON_SECRET` (`401` verified live without auth) |
| GitHub Actions CI | **Active** | Runs unit, integration, 5 E2E suites, secret scan, and audits |
| Hybrid-Local Search & Recommendations | **Active** | Deterministic, zero paid API required |
| Deterministic AI Assistant | **Active** | Catalog-aware fallback live on public demo |
| Render Free Standby | **Rollback Only** | Preserved online pending explicit decommissioning approval |
| Razorpay Sandbox (`PAYMENT_MODE=test`) | **Intentionally disabled** | Pending external `rzp_test_*` credentials; live keys blocked |
| Google OAuth / OIDC | **Intentionally disabled** | Backend RS256 JWKS verifier ready; pending `GOOGLE_CLIENT_ID` |
| Resend Email Delivery | **Intentionally disabled** | Outbox verified locally (`preview`); pending `EMAIL_API_KEY` |
| Cloudinary Image Storage | **Intentionally disabled** | Local dev verified; prod pending Cloudinary credentials |
| OpenAI Live API | **Intentionally disabled** | Pending `OPENAI_API_KEY`; demo fallback active |
| Local Docker Verification | **Blocked locally** | Docker Desktop daemon stopped (non-blocking for Vercel) |

---

## Documentation Hub

| Document | Description |
|---|---|
| [V2.1_RELEASE_NOTES.md](V2.1_RELEASE_NOTES.md) | `v2.1.0` Vercel serverless migration release notes and metrics |
| [VERCEL_MIGRATION_REPORT.md](VERCEL_MIGRATION_REPORT.md) | Complete Render-to-Vercel migration summary, metrics, and status |
| [VERCEL_QA_REPORT.md](VERCEL_QA_REPORT.md) | Live Vercel production QA results (`17/17`), latencies, and Lighthouse |
| [VERCEL_DEPLOYMENT_GUIDE.md](VERCEL_DEPLOYMENT_GUIDE.md) | Step-by-step Vercel Hobby deployment and environment guide |
| [VERCEL_MIGRATION_PLAN.md](VERCEL_MIGRATION_PLAN.md) | Serverless architecture evaluation, compatibility audit, and plan |
| [VERCEL_ROLLBACK_GUIDE.md](VERCEL_ROLLBACK_GUIDE.md) | Zero-downtime rollback procedure back to Render |
| [ARCHITECTURE.md](ARCHITECTURE.md) | 20 Mermaid diagrams covering frontend, backend, schemas, AI, payments, PWA, and CI/CD |
| [API_REFERENCE.md](API_REFERENCE.md) | Complete REST API endpoint, auth, and rate-limit reference |
| [V2_SECURITY_REPORT.md](V2_SECURITY_REPORT.md) | Security controls, cryptography, upload/PWA boundaries, and known limitations |
| [V2_PRODUCTION_DEPLOYMENT_REPORT.md](V2_PRODUCTION_DEPLOYMENT_REPORT.md) | Historical `v2.0.0` Render verification and production config summary |
| [V2_MIGRATION_GUIDE.md](V2_MIGRATION_GUIDE.md) | Additive `v1.0.0 → v2.0.0` migration, Atlas export, and rollback procedure |
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | Current verified feature and deployment status |
| [CHANGELOG.md](CHANGELOG.md) | Version history across `v1.0.0`, `v2.0.0`, and Vercel migration |
| [MAINTENANCE_GUIDE.md](MAINTENANCE_GUIDE.md) | Health checks, backups, credential rotation, CI troubleshooting, and shutdown |
| [CAREER_PORTFOLIO.md](CAREER_PORTFOLIO.md) | Resume bullets, LinkedIn drafts, and GitHub profile blurb |
| [INTERVIEW_PREPARATION.md](INTERVIEW_PREPARATION.md) | 80 implementation-grounded technical interview Q&As |
| [DEMO_SCRIPT.md](DEMO_SCRIPT.md) | 30s, 1m, 2m, 5m, and 10m demo scripts and recording checklist |

---

## Known Limitations

- **Serverless cold starts & Hobby cron limit:** Occasional cold-start latency can occur after idle periods, and Vercel Hobby restricts scheduled cron jobs to once per day (`0 3 * * *`) — mitigated by throttled request-triggered reservation reconciliation.
- **Atlas IP allowlist trade-off:** Vercel Hobby has no static outbound IPs; DB security relies on TLS, strong rotated password, and `readWrite` scoped strictly to `shopwise-prod`.
- **PWA origin change:** Users who previously installed Shopwise+ from the Render origin must uninstall and reinstall from `https://shopwise-plus.vercel.app`.
- **Small demonstration catalog:** Six curated products seeded for portfolio exploration.
- **Optional integrations pending credentials:** Razorpay sandbox, Google OAuth, Resend live email, Cloudinary storage, and live OpenAI remain disabled until configured.
- **Manual refund reconciliation:** `refund_pending` orders flag captured payments awaiting review; automated refunds are not implemented.
- **Local Docker verification pending:** Docker Desktop daemon is stopped locally.
- **Search & recommendations scope:** Uses deterministic hybrid-local matching and content-based signals rather than neural embeddings or collaborative filtering.

---

## Future Enhancements

Potential roadmap ideas *(not yet implemented)*:

- Embedding-based semantic vector search and verified external LLM responses.
- Collaborative filtering and richer recommendation evaluation metrics.
- Multilingual product discovery and voice-assisted shopping.
- Verified production payment gateway and automated refund workflows.
- Distributed caching and Redis-backed rate limiting for multi-instance scaling.

---

## Author

**Avani D Poojary**  
Computer Science and Engineering | Full-Stack Development | AI-Assisted Applications | Software Engineering  

- **GitHub:** [@Avani02d](https://github.com/Avani02d)

---

## License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for details.

<div align="center">

<sub>If you found Shopwise+ helpful or interesting, feel free to star the repository.</sub>

<br />

<a href="#top">↑ Back to top</a>

</div>
