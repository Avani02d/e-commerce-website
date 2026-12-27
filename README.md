<a id="top"></a>

<div align="center">

![Shopwise+ banner](docs/assets/banner.svg)

# Shopwise+

**Discover something worth keeping.**

An AI-assisted e-commerce platform combining an editorial 3D product experience, natural-language search, personalized recommendations, secure commerce workflows, admin analytics, and serverless deployment on Vercel.

<p>
  <a href="https://github.com/Avani02d/e-commerce-website/releases/tag/v3.1.0"><img src="https://img.shields.io/badge/Release-v3.1.0-101010?style=flat-square" alt="Release v3.1.0" /></a>
  <a href="https://github.com/Avani02d/e-commerce-website/actions/workflows/ci.yml"><img src="https://github.com/Avani02d/e-commerce-website/actions/workflows/ci.yml/badge.svg" alt="GitHub Actions CI" /></a>
  <a href="https://shopwise-plus.avanidpoojary.tech"><img src="https://img.shields.io/badge/Live%20Demo-avanidpoojary.tech-b85c39?style=flat-square&logo=vercel&logoColor=white" alt="Live Demo on shopwise-plus.avanidpoojary.tech" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-5c5852?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/PWA-Installable-101010?style=flat-square" alt="Installable PWA" />
</p>

<p>
  <a href="https://shopwise-plus.avanidpoojary.tech"><strong>Live Demo</strong></a> ·
  <a href="#3d-experience">3D Experience</a> ·
  <a href="#core-features">Features</a> ·
  <a href="#system-architecture">Architecture</a> ·
  <a href="#getting-started">Getting Started</a> ·
  <a href="docs/README.md">Documentation</a>
</p>

</div>

> **Public Demo Notice:** Live production runs **`v3.1.0`** on **Vercel Hobby (`bom1` Mumbai)** with **MongoDB Atlas M0** (`$0/month`). Online payments (`PAYMENT_MODE=disabled`), live email (`EMAIL_MODE=disabled`), cloud image uploads (`IMAGE_STORAGE_MODE=disabled`), Google OAuth, and paid OpenAI calls remain intentionally disabled. Demonstration COD orders do not collect money or ship physical goods.

---

## Project Overview

**Shopwise+** moves beyond typical CRUD demo storefronts by pairing disciplined editorial UI and original Three.js 3D product presentation with server-authoritative commerce safety, concurrency controls, and serverless cloud architecture.

Shoppers can inspect the featured **Studio Wireless Headphones** in interactive 3D, search in natural language (such as *"headphones for studying under ₹2,000"*), compare up to four items side-by-side, read reviews, apply server-validated coupons, and install the storefront as a Progressive Web App.

---

## Verified `v3.1.0` Achievements

Measured live against [shopwise-plus.avanidpoojary.tech](https://shopwise-plus.avanidpoojary.tech) (`bom1` Edge CDN) and local isolated test runs. Historical `v2.1.0` and `v3.0.0` results remain in [`docs/testing/VERCEL_QA_REPORT.md`](docs/testing/VERCEL_QA_REPORT.md) and [`docs/reports/V3_PRODUCTION_RELEASE_REPORT.md`](docs/reports/V3_PRODUCTION_RELEASE_REPORT.md).

| Page / Metric | Live `v3.1.0` Result |
|---|---|
| **Homepage Desktop Lighthouse** | **95** Perf · **100** A11y · **100** BP · **100** SEO (`1.1 s` LCP · `0 ms` TBT · `0.006` CLS · `30 ms` TTFB) |
| **Homepage Mobile Lighthouse** | **97** Perf · **100** A11y · **100** BP · **100** SEO (`2.4 s` LCP · `0 ms` TBT · `0` CLS · `40 ms` TTFB) |
| **Product Catalog Mobile Lighthouse** | **96** Perf · **100** A11y · **100** BP · **100** SEO (`2.6 s` LCP · `0 ms` TBT · `0` CLS · `30 ms` TTFB) |
| **Product Details (Mug) Mobile** | **97** Perf · **100** A11y · **100** BP · **100** SEO (`2.4 s` LCP · `0 ms` TBT · `0` CLS · `30 ms` TTFB) |
| **Product Details (3D Headphones) Mobile** | **96** Perf · **100** A11y · **100** BP · **100** SEO (`2.5 s` LCP · `0 ms` TBT · `0.072` CLS · `30 ms` TTFB) |
| **Automated & Browser Checks** | **128 / 128** local (`63` unit/server + `65` isolated E2E) + live non-destructive QA |
| **Production Vulnerabilities** | **0 high/critical** across root, `client`, and `server` (`npm audit --omit=dev`) |
| **Bundle Discipline** | `106.96 kB` gzip initial JS · Three.js isolated in async chunk (`142.36 kB` gzip) |

---

## Live Production Showcase

Captured directly from [shopwise-plus.avanidpoojary.tech](https://shopwise-plus.avanidpoojary.tech).

| 3D Hero — Light Mode | 3D Hero — Dark Mode |
|---|---|
| <img src="docs/screenshots/3d-redesign/production/01-home-light.png" alt="Shopwise+ v3.0.0 live homepage with 3D headphones in light mode" width="100%" /> | <img src="docs/screenshots/3d-redesign/production/02-home-dark.png" alt="Shopwise+ v3.0.0 live homepage with 3D headphones in dark mode" width="100%" /> |

| Scroll-Driven Product Storytelling | Interactive 360° 3D Product Viewer |
|---|---|
| <img src="docs/screenshots/3d-redesign/production/03-story-showcase.png" alt="Scroll-driven storytelling showcase with live catalog specifications" width="100%" /> | <img src="docs/screenshots/3d-redesign/production/06-product-3d-viewer.png" alt="Interactive 3D viewer with zoom, pause, reset, and expand controls" width="100%" /> |

| Product Catalog (WebP Studio Photos) | Shopping Assistant (Demo Fallback) |
|---|---|
| <img src="docs/screenshots/3d-redesign/production/04-products.png" alt="Shopwise+ product catalog with studio WebP photography" width="100%" /> | <img src="docs/screenshots/3d-redesign/production/09-assistant.png" alt="Refined catalog-grounded shopping assistant panel" width="100%" /> |

<details>
<summary><strong>More live v3.0.0 screenshots (Gallery, Search, Compare, Wishlist, Cart, Account, Mobile, Reduced Motion)</strong></summary>

| Studio Photo Gallery | Natural-Language Search |
|---|---|
| <img src="docs/screenshots/3d-redesign/production/05-product-gallery.png" alt="Product details studio photography gallery" width="100%" /> | <img src="docs/screenshots/3d-redesign/production/07-semantic-search.png" alt="Natural-language budget search" width="100%" /> |

| Product Comparison | Account & OAuth Fallback |
|---|---|
| <img src="docs/screenshots/3d-redesign/production/08-compare.png" alt="Side-by-side comparison page" width="100%" /> | <img src="docs/screenshots/3d-redesign/production/12-account.png" alt="Split-screen account authentication" width="100%" /> |

| Wishlist | Shopping Cart |
|---|---|
| <img src="docs/screenshots/3d-redesign/production/10-wishlist.png" alt="Wishlist view" width="100%" /> | <img src="docs/screenshots/3d-redesign/production/11-cart.png" alt="Shopping cart view" width="100%" /> |

| Mobile Homepage (`375×812`) | Mobile Product Details (`375×812`) |
|---|---|
| <img src="docs/screenshots/3d-redesign/production/13-mobile-home.png" alt="Mobile homepage layout" width="100%" /> | <img src="docs/screenshots/3d-redesign/production/15-mobile-product-detail.png" alt="Mobile product details layout" width="100%" /> |

</details>

---

## 3D Experience

> **Coming in v4.0.0 (in review):** this section describes the next version. The live site and the screenshots above are `v3.1.0`. See the [draft release notes](docs/releases/v4.0.0.md) and the [implementation report](docs/reports/PREMIUM_MOTION_REPORT.md).

| Homepage, before and after | Scroll story, before and after |
|---|---|
| <img src="docs/screenshots/premium-3d-motion/compare-hero.webp" alt="Homepage in v3.1.0 on the left and v4.0.0 on the right" width="100%" /> | <img src="docs/screenshots/premium-3d-motion/compare-story.webp" alt="Product story in v3.1.0 on the left and v4.0.0 on the right" width="100%" /> |

Videos: [photograph to 3D](docs/media/premium-3d-motion/cinematic-hero.mp4), [scroll story](docs/media/premium-3d-motion/scroll-story.mp4), [product viewer](docs/media/premium-3d-motion/product-viewer.mp4)

Only **Studio Wireless Headphones** has a 3D model. It was built in code from the two product photographs (`buildHeadphones.js`), so there is no model file to download. The other products use photographs.

- **Homepage:** the product photograph appears first, then hands over to the 3D model in the same pose. On desktop, one and a half screens of scrolling move the camera to the cushion, headband and microphone, ending at the price and Add to cart. Scrolling itself is never slowed or captured, and "Skip to products" is always there.
- **Product page:** drag, swipe or use the arrow keys to turn; zoom, reset, full screen, and two hotspots that repeat what the catalog says.
- **Loading:** Three.js and GSAP load after the page has finished loading. Phones do not download them on the homepage. One canvas per page, drawn only when something changes.
- **Fallbacks:** photographs are used when WebGL is missing or lost, on low-powered devices, where the scene turns out to draw too slowly, and on the homepage when reduced motion is on.

Details: [motion system](docs/design/MOTION_DESIGN_SYSTEM.md) · [design system](docs/design/DESIGN_SYSTEM.md) · [3D assets](docs/design/3D_ASSET_GUIDE.md)

---

## Core Features

- **Discovery:** Hybrid natural-language search (`hybrid-local` with budget/typo/synonym parsing), content-based recommendations, recently viewed history, 2–4 item side-by-side comparison, and catalog-grounded demo assistant.
- **Storefront:** 13 bundled WebP studio product photos (`490.5 KB` total), Quick View modal, slide-over Cart Drawer, fullscreen gallery Lightbox, wishlist, reviews & ratings, server-validated coupons, order history, and in-memory `pdfkit` summaries.
- **Admin Console:** Collapsible `AdminSidebar` across analytics (strict revenue separation, CSV export), catalog CRUD & image uploads, orders, reviews moderation, coupons, and notification outbox.
- **Security & Reliability:** HS256 JWT + DB-backed RBAC, single-use SHA-256 password reset invalidation, integer-paise server pricing, atomic stock & coupon concurrency guards, MongoDB TTL distributed rate limiting (`RateLimitCounter`), Helmet 9 CSP, strict CORS, and `PAYMENT_MODE=disabled` safety.
- **PWA & Serverless:** Installable manifest, `sw.js` (`shopwise-static-v4`, strict private-API exclusions, Three.js excluded from precache), CSP-clean `/offline.html`, single-project Vercel Hobby (`bom1`), and `CRON_SECRET`-protected daily maintenance sweep.

---

## System Architecture

```mermaid
flowchart LR
    U["Customer / Admin"] --> CDN["Vercel Edge CDN<br/>(React 19 + Vite 8 + PWA)"]
    CDN -.->|"async lazy chunk"| WGL["Three.js PBR Scene & 360° Viewer<br/>(Studio Wireless Headphones only)"]
    CDN -->|"/api/*"| API["Express 5 Serverless Function<br/>(api/index.js · bom1 Mumbai)"]
    API --> SEC["Helmet 9 CSP · CORS · Sanitizer<br/>JWT · RBAC · Mongo Rate Limit"]
    SEC --> SVC["Discovery & Commerce Services<br/>Search · Recs · Orders · Coupons · PDF"]
    SVC --> DB[("MongoDB Atlas M0<br/>shopwise-prod (Cached Pool)")]
    CRON["Vercel Cron (0 3 * * *)<br/>CRON_SECRET"] --> API
    SVC -.->|"disabled in demo"| OPT["Razorpay · Resend · Cloudinary<br/>Google OAuth · OpenAI"]
```

Detailed diagrams (20 workflows) live in [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md).

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React `19.3.1`, Vite `8.4.5`, React Router `7.18.8`, `Manrope`, CSS custom properties |
| **3D & Motion** | `three` 0.188 (model and studio lighting built in code), GSAP with ScrollTrigger for the scroll story, CSS transitions, `MotionContext` |
| **Backend** | Node.js `22+`, Express `5.3.0`, Mongoose `9.13.6`, `pdfkit 0.21.0`, Helmet `9.0.0` |
| **Database** | MongoDB Atlas M0 (production), MongoDB 8 (local / CI) |
| **Auth & Security** | `jsonwebtoken` (HS256), `bcryptjs`, Google OIDC RS256 JWKS, MongoDB TTL rate limiting |
| **Testing & CI/CD** | `node:test`, `playwright-core 1.66`, `lighthouse 13.9`, GitHub Actions (`checkout@v7`, `setup-node@v7`), Vercel Hobby (`bom1`) |

---

## Getting Started

```bash
git clone https://github.com/Avani02d/e-commerce-website.git
cd e-commerce-website
npm ci && npm ci --prefix client && npm ci --prefix server
cp server/.env.example server/.env && cp client/.env.example client/.env
npm --prefix server run seed:products   # Local MongoDB only — never production
npm run dev                             # API :5000 + Client :5173
```

```bash
npm run check          # Vite build + 34 server/API syntax checks
npm test               # Client security & DB-outage (HTTP 503) tests
npm run test:server    # 16 backend & Vercel serverless suites
npm run test:e2e:all   # 5 isolated Playwright E2E suites (temp MongoDB DBs)
npm run audit:lighthouse
npm run test:e2e:motion    # Animation, 3D, fallback, clean-up and layout checks
npm run test:e2e:browsers  # Shopping journey in Chromium, Firefox and WebKit (build with VITE_ENABLE_PAYMENTS=true)
```

Full setup instructions live in [`docs/guides/SETUP.md`](docs/guides/SETUP.md).

---

## Repository Structure

```text
e-commerce-website/
├── .github/                  # CI workflow, issue/PR templates, Dependabot
├── api/                      # Vercel serverless Express entry point
├── client/
│   ├── public/               # PWA manifest, sw.js, offline.html, icons, WebP photos
│   └── src/
│       ├── components/       # admin, assistant, cart, common, product, three
│       ├── context/          # Auth, Cart, Compare, Motion, Theme, Toast, Wishlist
│       ├── pages/            # ProductDetails, Compare, OrderDetails, PasswordReset
│       ├── services/         # API client & Razorpay loader
│       └── utils/            # productMedia.js (incl. hasVerified3DModel)
├── server/                   # Express 5 API (config, controllers, middleware, models, routes, services, scripts, tests)
├── e2e/                      # Isolated Playwright runner, 7 suites & Lighthouse audit
├── docs/                     # assets, architecture, api, guides, design, security, testing, portfolio, releases, reports, screenshots, archive
├── README.md · CHANGELOG.md · CONTRIBUTING.md · SECURITY.md · LICENSE
└── vercel.json · Dockerfile · docker-compose.yml · render.yaml (legacy)
```

---

## Security & Documentation

- **Security Policy:** [`SECURITY.md`](SECURITY.md) · [`docs/security/V2_SECURITY_REPORT.md`](docs/security/V2_SECURITY_REPORT.md)
- **Full Documentation Hub:** [`docs/README.md`](docs/README.md)
- **Design & 3D Docs:** [`CREATIVE_DIRECTION.md`](docs/design/CREATIVE_DIRECTION.md) · [`MOTION_DESIGN_SYSTEM.md`](docs/design/MOTION_DESIGN_SYSTEM.md) · [`3D_ASSET_GUIDE.md`](docs/design/3D_ASSET_GUIDE.md) · [`ASSET_LICENSES.md`](docs/design/ASSET_LICENSES.md)
- **Release & Reports:** [`v4.0.0.md` (draft)](docs/releases/v4.0.0.md) · [`PREMIUM_MOTION_REPORT.md`](docs/reports/PREMIUM_MOTION_REPORT.md) · [`v3.0.0.md`](docs/releases/v3.0.0.md) · [`V3_PRODUCTION_RELEASE_REPORT.md`](docs/reports/V3_PRODUCTION_RELEASE_REPORT.md) · [`3D_PERFORMANCE_REPORT.md`](docs/testing/3D_PERFORMANCE_REPORT.md)
- **Career Resources:** [`CAREER_PORTFOLIO.md`](docs/portfolio/CAREER_PORTFOLIO.md) · [`INTERVIEW_PREPARATION.md`](docs/portfolio/INTERVIEW_PREPARATION.md) · [`DEMO_SCRIPT.md`](docs/portfolio/DEMO_SCRIPT.md)

---

## Known Limitations

- v4.0.0 was tested in Chromium, Firefox and WebKit and with emulated phones, not on physical phones or in Safari itself.
- Interactive 3D rendering is currently provided only for **Studio Wireless Headphones**; the other five products use studio photography.
- Optional third-party integrations (Razorpay keys, Resend email, Cloudinary uploads, Google OAuth, paid OpenAI) remain disabled on the public demo.
- `ceramic-pour-over-mug-2.webp` is a clean macro crop of the original mug studio shot due to earlier image-API quota limits.
- Free-tier serverless cold starts can occur after idle periods on Vercel Hobby.

---

## Author & License

**Avani D Poojary** — GitHub: [@Avani02d](https://github.com/Avani02d) · Live: [shopwise-plus.avanidpoojary.tech](https://shopwise-plus.avanidpoojary.tech)

Licensed under the [MIT License](LICENSE).
