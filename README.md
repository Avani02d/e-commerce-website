<a id="top"></a>

<div align="center">

![Shopwise+ Banner](docs/assets/banner.svg)

# Shopwise+

**Discover Smarter. Shop Better.**

An AI-assisted e-commerce platform combining intelligent product discovery, personalized shopping, secure commerce workflows, advanced analytics, and modern serverless architecture.

<p>
  <a href="https://github.com/Avani02d/e-commerce-website/releases/tag/v2.1.0"><img src="https://img.shields.io/badge/Release-v2.1.0-141416?style=flat-square" alt="Release v2.1.0" /></a>
  <a href="https://github.com/Avani02d/e-commerce-website/actions/workflows/ci.yml"><img src="https://github.com/Avani02d/e-commerce-website/actions/workflows/ci.yml/badge.svg" alt="GitHub Actions CI" /></a>
  <a href="https://shopwise-plus.vercel.app"><img src="https://img.shields.io/badge/Live%20Demo-Vercel%20(bom1)-b85c39?style=flat-square&logo=vercel&logoColor=white" alt="Live Demo on Vercel" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-5d807f?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/PWA-Installable-141416?style=flat-square" alt="Installable PWA" />
</p>

<p>
  <a href="https://shopwise-plus.vercel.app"><strong>Live Demo</strong></a> ·
  <a href="#core-features">Features</a> ·
  <a href="#system-architecture">Architecture</a> ·
  <a href="#getting-started">Getting Started</a> ·
  <a href="docs/README.md">Documentation</a> ·
  <a href="https://github.com/Avani02d/e-commerce-website/releases">Releases</a>
</p>

</div>

> **Public Demo Notice:** Live production runs **`v2.1.0`** on **Vercel Hobby (`bom1` Mumbai)** with **MongoDB Atlas M0** (`$0/month`). Online payments (`PAYMENT_MODE=disabled`), live email (`EMAIL_MODE=disabled`), cloud image uploads (`IMAGE_STORAGE_MODE=disabled`), Google OAuth, and paid OpenAI calls are intentionally disabled. Demonstration COD orders do not collect real money or ship physical goods.

---

## Project Overview

Most demo storefronts stop at basic CRUD listings and client-calculated totals. **Shopwise+** combines intuitive, AI-assisted product discovery with production-grade commerce safety, concurrency controls, and serverless cloud engineering.

Shoppers can search in natural language (such as *"headphones for studying under ₹2,000"*), receive content-based recommendations, compare items side-by-side, read reviews, apply server-validated coupons, and install the storefront as a Progressive Web App. Behind the scenes, an Express 5 serverless API and MongoDB Atlas enforce integer-paise server pricing, atomic inventory and coupon guards, distributed rate limiting, role-protected analytics, and automated CI/CD checks.

---

## Key Achievements

The metrics below are verified **`v2.1.0` Vercel production release results** (not continuously polling live counters). Full logs live in [`docs/testing/VERCEL_QA_REPORT.md`](docs/testing/VERCEL_QA_REPORT.md).

| Metric | Verified `v2.1.0` Result |
|---|---|
| **Total Passing QA Checks** | **145 / 145** (`63` automated + `65` isolated E2E + `17` live Vercel QA) |
| **Desktop Homepage Lighthouse** | **100** Perf · **100** A11y · **100** BP · **100** SEO (`30 ms` root TTFB) |
| **Mobile Homepage Lighthouse** | **99** Perf · **100** A11y · **100** BP · **100** SEO (`LCP 1.7 s`) |
| **Mobile Catalog Lighthouse** | **99** Perf · **100** A11y · **100** BP · **100** SEO (`CLS 0`) |
| **Mobile Product Detail Lighthouse** | **93** Perf · **100** A11y · **100** BP · **100** SEO (`LCP 2.7 s`) |
| **Production Vulnerabilities** | **0 high/critical** reported across root, `client`, and `server` (`npm audit --omit=dev`) |
| **Serverless & Security** | Vercel `bom1` · Atomic MongoDB-backed rate limiting · **20** Mermaid diagrams |
| **Visual Documentation** | **12** live Vercel production screenshots |

*(Historical Render `v2.0.0` measurements and screenshots are archived separately under [`docs/archive/v2/`](docs/archive/v2/) and [`docs/screenshots/v2/production/`](docs/screenshots/v2/production/).)*

---

## Application Showcase

All primary screenshots below were captured from the live **`v2.1.0`** production deployment at [shopwise-plus.vercel.app](https://shopwise-plus.vercel.app).

| Homepage — Light Mode | Homepage — Dark Mode |
|---|---|
| <img src="docs/screenshots/vercel/production/01-home-light.png" alt="Shopwise+ v2.1.0 live homepage in light mode on Vercel" width="100%" /> | <img src="docs/screenshots/vercel/production/02-home-dark.png" alt="Shopwise+ v2.1.0 live homepage in dark mode on Vercel" width="100%" /> |

| Natural-Language Search | Product Comparison |
|---|---|
| <img src="docs/screenshots/vercel/production/04-semantic-search.png" alt="Hybrid natural-language search parsing category and budget" width="100%" /> | <img src="docs/screenshots/vercel/production/06-compare.png" alt="Side-by-side product comparison page" width="100%" /> |

| Product Details & Reviews | AI Shopping Assistant |
|---|---|
| <img src="docs/screenshots/vercel/production/05-product-details-reviews.png" alt="Product details with specs, gallery, and reviews" width="100%" /> | <img src="docs/screenshots/vercel/production/07-ai-assistant.png" alt="Catalog-aware AI shopping assistant" width="100%" /> |

<details>
<summary><strong>More live v2.1.0 screenshots (Catalog, Wishlist, Cart, Login, Offline PWA, Mobile)</strong></summary>

| Product Catalog | Mobile Storefront (`375×812`) |
|---|---|
| <img src="docs/screenshots/vercel/production/03-products.png" alt="Live product catalog" width="100%" /> | <img src="docs/screenshots/vercel/production/12-mobile-home.png" alt="Mobile responsive homepage at 375x812" width="100%" /> |

| Wishlist | Shopping Cart |
|---|---|
| <img src="docs/screenshots/vercel/production/09-wishlist.png" alt="Wishlist page" width="100%" /> | <img src="docs/screenshots/vercel/production/10-cart.png" alt="Shopping cart page" width="100%" /> |

| Sign In (OAuth Graceful Fallback) | Offline PWA Shell |
|---|---|
| <img src="docs/screenshots/vercel/production/08-login-oauth.png" alt="Login page with safe Google OAuth fallback" width="100%" /> | <img src="docs/screenshots/vercel/production/11-pwa-offline.png" alt="CSP-clean offline PWA fallback" width="100%" /> |

</details>

<details>
<summary><strong>Unmerged v3.0 frontend redesign preview (local branch captures — not yet live)</strong></summary>

These captures reflect the editorial redesign, bundled WebP studio photography, Quick View modal, and slide-over Cart Drawer on this branch prior to final preview approval and release. See [`docs/testing/QA_REPORT.md`](docs/testing/QA_REPORT.md).

| Preview Homepage (Light) | Preview Product Gallery |
|---|---|
| <img src="docs/screenshots/v3/preview/01-home-light.png" alt="v3.0 preview homepage with studio photography" width="100%" /> | <img src="docs/screenshots/v3/preview/05-product-details-gallery.png" alt="v3.0 preview product details gallery" width="100%" /> |

| Preview Cart Drawer | Preview Quick View Modal |
|---|---|
| <img src="docs/screenshots/v3/preview/06-cart-drawer.png" alt="v3.0 preview slide-over cart drawer" width="100%" /> | <img src="docs/screenshots/v3/preview/04-quickview-modal.png" alt="v3.0 preview quick view modal" width="100%" /> |

</details>

---

## Core Features

### Intelligent Shopping
- **Hybrid natural-language search (`hybrid-local`):** Parses budget, category, intent, typos, and synonyms with deterministic fallback.
- **Personalized recommendations:** Content-based similarity and session-aware suggestions with cold-start handling.
- **Product comparison:** Compare 2–4 products side-by-side grounded strictly in live catalog specifications.
- **Catalog-aware shopping assistant:** Multi-turn helper with prompt-injection guards, timeouts, and safe demo fallback.

### Customer Experience
- Product details, ratings & reviews (with `Demo order` vs. `Verified purchase` badges), wishlist, stock-aware cart, server-validated coupons, order history, cancellation/restocking, and in-memory PDF order summaries (`pdfkit`).
- Responsive light & dark themes; local preview branch adds studio WebP galleries, Quick View modal, Cart Drawer, and fullscreen Lightbox.

### Business Management
- Role-protected admin console for catalog CRUD, order management, review moderation, coupon management, analytics dashboard (integer-paise financial separation), formula-safe CSV exports, and notification outbox monitoring.

### Security & Reliability
- HS256 JWT authentication with DB-backed admin role re-validation and single-use SHA-256 password reset invalidation.
- Order-first integer-paise pricing, atomic inventory reservation & coupon concurrency guards, and 30-minute unpaid online order expiry (COD exempt).
- Atomic MongoDB-backed distributed rate limiting (`RateLimitCounter` TTL collection) with DB-outage in-memory fallback.
- Payment signature/webhook verification infrastructure (disabled in public demo; mock & `razorpay_test` paths verified locally).

### Platform Experience
- Installable Progressive Web App (`manifest.webmanifest`, `sw.js`, CSP-clean `/offline.html`) with strict private-API cache exclusions.
- Single-project **Vercel Hobby (`bom1`)** serverless deployment with `CRON_SECRET`-protected daily maintenance sweep and throttled opportunistic reconciliation.

---

## System Architecture

```mermaid
flowchart LR
    U["Customer / Admin"] --> CDN["Vercel Edge CDN<br/>(React 19 + Vite 8 SPA + PWA)"]
    CDN -->|"/api/*"| API["Express 5 Serverless Function<br/>(api/index.js · bom1 Mumbai)"]
    API --> SEC["Helmet CSP · CORS · Sanitizer<br/>JWT · RBAC · Mongo Rate Limit"]
    SEC --> SVC["Discovery & Commerce Services<br/>Search · Recs · Orders · Coupons · PDF"]
    SVC --> DB[("MongoDB Atlas M0<br/>shopwise-prod (Cached Pool)")]
    CRON["Vercel Cron (0 3 * * *)<br/>CRON_SECRET"] --> API
    GH["GitHub Actions CI<br/>Tests · E2E · Audit · Secret Scan"] -.-> CDN

    subgraph OPT["Optional External Integrations (Disabled on Public Demo)"]
        direction LR
        P["Razorpay"]
        E["Resend Email"]
        C["Cloudinary"]
        G["Google OAuth"]
        O["OpenAI"]
    end

    SVC -.->|"disabled"| OPT
```

For all 20 detailed diagrams (auth, OAuth, search, recommendations, concurrency, outbox, PDF, PWA, and CI/CD), see [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md).

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React `19.3.1`, Vite `8.4`, React Router `7.18`, CSS custom properties |
| **Backend** | Node.js `22+`, Express `5.3.0`, Mongoose `9.13`, `pdfkit 0.21` |
| **Database** | MongoDB Atlas M0 (production), MongoDB 8 (local / CI) |
| **Authentication** | `jsonwebtoken` (HS256), `bcryptjs`, Google OIDC RS256 JWKS verification |
| **AI & Discovery** | Deterministic `hybrid-local` search & content-based recommendations; optional OpenAI API |
| **Security** | Helmet CSP, strict CORS, NoSQL/prototype sanitizer, `express-rate-limit` + MongoDB TTL store |
| **Testing & QA** | `node:test`, `playwright-core 1.66`, `lighthouse 13.9` |
| **Cloud & CI/CD** | Vercel Hobby (`bom1`), GitHub Actions (`ubuntu-latest` + MongoDB 8), legacy `render.yaml` |
| **PWA** | Web App Manifest, Service Worker (`sw.js`), maskable PNG icons, CSP-clean offline shell |

---

## Getting Started

### Prerequisites
- **Node.js `>= 22`** and `npm`
- **Local MongoDB 8** running on `mongodb://127.0.0.1:27017` *(never point local development at `shopwise-prod`)*

### Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/Avani02d/e-commerce-website.git
cd e-commerce-website

# 2. Install dependencies (root, client, and server)
npm ci
npm ci --prefix client
npm ci --prefix server

# 3. Copy environment examples (do not commit real .env files)
cp server/.env.example server/.env
cp client/.env.example client/.env

# 4. Seed demo products into your local database
npm --prefix server run seed:products

# 5. Start API (http://localhost:5000) and storefront (http://localhost:5173)
npm run dev
```

### Build & Test Commands

```bash
npm run check          # Vite production build + server/API syntax checks
npm test               # Client security & DB-outage (HTTP 503) tests
npm run test:server    # Backend integration & Vercel serverless tests
npm run test:e2e:all   # All 5 isolated Playwright E2E suites (temp MongoDB DBs)
npm run audit:lighthouse
```

For full environment variable tables, Windows PowerShell examples, and admin account promotion, see [`docs/guides/SETUP.md`](docs/guides/SETUP.md).

---

## Repository Structure

```text
e-commerce-website/
├── .github/                  # CI workflow, issue/PR templates, Dependabot
├── api/                      # Vercel serverless Express entry point
├── client/
│   ├── public/               # PWA manifest, sw.js, offline.html, icons, WebP product images
│   └── src/
│       ├── components/       # Grouped by responsibility: admin, assistant, cart, common, product
│       ├── context/          # Auth, Cart, Compare, Theme, Toast, Wishlist providers
│       ├── pages/            # Route-level pages (ProductDetails, Compare, OrderDetails, Reset)
│       ├── services/         # API client & Razorpay loader
│       └── utils/            # Product media resolver
├── server/                   # Express 5 API (config, controllers, middleware, models, routes, services, scripts, tests)
├── e2e/                      # Isolated Playwright E2E runner, 5 suites & Lighthouse audit
├── docs/
│   ├── assets/               # banner.svg & 1280×640 social-preview.png
│   ├── architecture/         # System architecture & 20 Mermaid diagrams
│   ├── api/                  # Complete REST API reference
│   ├── guides/               # Setup, deployment, maintenance & rollback guides
│   ├── design/               # Design system, UI/UX plan, product images & redesign report
│   ├── security/             # Security hardening report
│   ├── testing/              # Live Vercel QA & v3.0 preview QA reports
│   ├── portfolio/            # Career portfolio, 88 interview Q&As & demo scripts
│   ├── releases/             # Release notes (v2.0.0, v2.1.0)
│   ├── reports/              # Current project status & restructure report
│   ├── screenshots/          # Live Vercel (v2.1.0), v3 preview & archived screenshots
│   └── archive/              # Historical v1, v2 & Render-migration docs
├── README.md                 # Project showcase & quick start
├── CHANGELOG.md              # Version history
├── CONTRIBUTING.md           # Contribution guidelines
├── SECURITY.md               # Security policy & responsible disclosure
├── Dockerfile                # Multi-stage non-root container image
├── docker-compose.yml        # Local containerized stack
├── render.yaml               # Legacy Render blueprint (standby rollback)
└── vercel.json               # Vercel build, bom1 region, headers, cron & rewrites
```

---

## Testing & Performance

- **CI Pipeline:** GitHub Actions runs syntax checks, production builds, `npm test`, `npm run test:server` (against MongoDB 8), all 5 isolated Playwright E2E suites, secret scanning, API smoke test, and `npm audit --omit=dev --audit-level=high`.
- **Live `v2.1.0` Vercel Audits:** Verified at [shopwise-plus.vercel.app](https://shopwise-plus.vercel.app) with `17/17` non-destructive checks and `100 / 99 / 99 / 93` Lighthouse Performance (`100` A11y / BP / SEO across all audited pages). See [`docs/testing/VERCEL_QA_REPORT.md`](docs/testing/VERCEL_QA_REPORT.md).
- **v3.0 Preview Branch Audits:** Verified locally with `128/128` automated & E2E checks plus `12` visual captures (`0` console/page/broken-image/`320–1920px` overflow). Local mobile Slow 4G catalog/detail Lighthouse tuning remains documented transparently in [`docs/testing/QA_REPORT.md`](docs/testing/QA_REPORT.md).

---

## Security

Key controls include strict CSP & HSTS headers, NoSQL/prototype sanitization, HS256 JWT validation with DB-backed RBAC, atomic inventory & coupon updates, MongoDB-backed distributed rate limiting, timing-safe webhook signature verification, and secret-scanned CI.

See [`SECURITY.md`](SECURITY.md) for responsible disclosure and [`docs/security/V2_SECURITY_REPORT.md`](docs/security/V2_SECURITY_REPORT.md) for the detailed security review.

---

## Deployment

- **Primary Production:** Single-project **Vercel Hobby (`bom1` Mumbai)** with automatic GitHub deployments from `main` — see [`docs/guides/DEPLOYMENT.md`](docs/guides/DEPLOYMENT.md).
- **Rollback & Legacy Config:** Instant deployment rollback via Vercel plus standby legacy `render.yaml` notes in [`docs/guides/ROLLBACK.md`](docs/guides/ROLLBACK.md).
- **Operations:** Health checks, backups, and credential rotation in [`docs/guides/MAINTENANCE.md`](docs/guides/MAINTENANCE.md).

---

## Documentation

Browse the complete index in [`docs/README.md`](docs/README.md):

- [Architecture & Diagrams](docs/architecture/ARCHITECTURE.md) · [REST API Reference](docs/api/API_REFERENCE.md)
- [Setup Guide](docs/guides/SETUP.md) · [Vercel Deployment](docs/guides/DEPLOYMENT.md) · [Maintenance](docs/guides/MAINTENANCE.md) · [Rollback](docs/guides/ROLLBACK.md)
- [Design System](docs/design/DESIGN_SYSTEM.md) · [Live QA Report](docs/testing/VERCEL_QA_REPORT.md) · [Security Report](docs/security/V2_SECURITY_REPORT.md)
- [Career Portfolio](docs/portfolio/CAREER_PORTFOLIO.md) · [Interview Prep (88 Q&As)](docs/portfolio/INTERVIEW_PREPARATION.md) · [Demo Script](docs/portfolio/DEMO_SCRIPT.md)
- [Release Notes (`v2.1.0`)](docs/releases/v2.1.0.md) · [Historical Archive](docs/archive/README.md)

---

## Known Limitations

- Free-tier serverless cold starts can occur after idle periods on Vercel Hobby.
- Optional third-party integrations (Razorpay live/test keys, Resend email, Cloudinary uploads, Google OAuth, paid OpenAI) remain disabled on the public demo.
- Docker Compose configuration is included, though local Docker Desktop verification requires a running daemon.
- Product images on the unmerged v3.0 preview branch include 12 distinct generated studio photos plus 1 macro crop due to image-API quota limits (see [`docs/design/PRODUCT_IMAGES.md`](docs/design/PRODUCT_IMAGES.md)).

---

## Author

**Avani D Poojary**
- GitHub: [@Avani02d](https://github.com/Avani02d)
- Repository: [Avani02d/e-commerce-website](https://github.com/Avani02d/e-commerce-website)
- Live App: [shopwise-plus.vercel.app](https://shopwise-plus.vercel.app)

---

## License

Licensed under the [MIT License](LICENSE).
