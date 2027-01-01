<a id="top"></a>

<div align="center">

![Shopwise+ banner](docs/assets/banner.svg)

# Shopwise+

**Headphones for studying and calls, and a shop built around them.**

An AI-assisted e-commerce platform combining an editorial 3D product experience, natural-language search, personalized recommendations, secure commerce workflows, admin analytics, and serverless deployment on Vercel.

<p>
  <a href="https://github.com/Avani02d/e-commerce-website/releases/tag/v4.1.0"><img src="https://img.shields.io/badge/Release-v4.1.0-101010?style=flat-square" alt="Release v4.1.0" /></a>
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

> **Public Demo Notice:** Live production runs **`v4.1.0`** on **Vercel Hobby (`bom1` Mumbai)** with **MongoDB Atlas M0** (`$0/month`). Online payments (`PAYMENT_MODE=disabled`), live email (`EMAIL_MODE=disabled`), cloud image uploads (`IMAGE_STORAGE_MODE=disabled`), Google OAuth, and paid OpenAI calls remain intentionally disabled. Demonstration COD orders do not collect money or ship physical goods.

---

## Project Overview

**Shopwise+** moves beyond typical CRUD demo storefronts by pairing disciplined editorial UI and original Three.js 3D product presentation with server-authoritative commerce safety, concurrency controls, and serverless cloud architecture.

Shoppers can inspect the featured **Studio Wireless Headphones** in interactive 3D, search in natural language (such as *"headphones for studying under ₹2,000"*), compare up to four items side-by-side, read reviews, apply server-validated coupons, and install the storefront as a Progressive Web App.

---

## Verified `v4.1.0` Results

| Page | Performance, phone | Performance, desktop | Largest paint, phone | Largest paint, desktop | Layout shift |
|---|---|---|---|---|---|
| Home | 98 | 100 | 2.05 s | 0.47 s | 0 |
| Catalog | 99 | 100 | 1.86 s | 0.45 s | 0 |
| Headphones | 99 | 100 | 1.84 s | 0.45 s | 0 |

Measured on the live site on 1 January 2027, median of three runs, one at a time. Accessibility, best practices and SEO are 100 on every page. Blocking time is at most 122 ms on phones and 0 ms on desktop. Earlier results are in the [v4.0.0 release notes](docs/releases/v4.0.0.md).

| Check | Result |
|---|---|
| Automated checks | 314 pass: 125 server, 24 client and outage, 65 shopping, 21 catalog and 3D, 23 admin area, 21 motion, 35 in Chromium, Firefox and WebKit |
| Management test on the live shop | Product, stock, coupon, order with cancellation and review: everything back to 17 products and 269 units |
| Live shop, read only | 28 of 28: products, pictures, 3D, search, comparison, layouts |
| Administrator routes | 50 of 50 refuse visitors, shoppers and former administrators |
| Package vulnerabilities | 0 known (`npm audit`) |

---|---|---|---|---|---|
| Home | 99 | 100 | 1.96 s | 0.41 s | 0 |
| Catalog | 99 | 100 | 1.98 s | 0.43 s | 0 |
| Headphones | 100 | 100 | 1.81 s | 0.43 s | 0 |

Measured on the live site on 27 December 2026, median of three runs. Accessibility, best practices and SEO are 100 on every page. Blocking time is at most 24 ms on phones and 0 on desktop. Earlier results are in the [v3.1.0 release notes](docs/releases/v3.1.0.md).

| Check | Result |
|---|---|
| Automated checks | 184 pass: 63 server and client, 65 shopping, 21 motion and 3D, 35 in Chromium, Firefox and WebKit |
| Package vulnerabilities | 0 known (`npm audit`) |
| First script, compressed | 110 kB. 3D code loads after the page, or when the 3D view is opened |

---

## Live Showcase

Captured from [shopwise-plus.avanidpoojary.tech](https://shopwise-plus.avanidpoojary.tech) on 1 January 2027. Phone images come from an emulated phone.

| Homepage, light | Homepage, dark |
|---|---|
| <img src="docs/screenshots/v4.1/production/desktop-home.webp" alt="Homepage with the headphones in 3D, light theme" width="100%" /> | <img src="docs/screenshots/v4.1/production/desktop-home-dark.webp" alt="Homepage with the headphones in 3D, dark theme" width="100%" /> |

| Catalog | Search by need |
|---|---|
| <img src="docs/screenshots/v4.1/production/desktop-catalog.webp" alt="Product catalog with filters" width="100%" /> | <img src="docs/screenshots/v4.1/production/desktop-search.webp" alt="Search for bags for a 16 inch laptop, with what it understood" width="100%" /> |

| Comparison by family | Headphones in 3D |
|---|---|
| <img src="docs/screenshots/v4.1/production/desktop-compare.webp" alt="Two pairs of sneakers compared" width="100%" /> | <img src="docs/screenshots/v4.1/production/desktop-3d-headphones.webp" alt="Headphones in the 3D view" width="100%" /> |

| Earbuds in 3D | Desk lamp in 3D |
|---|---|
| <img src="docs/screenshots/v4.1/production/desktop-3d-earbuds.webp" alt="Pocket Wireless Earbuds in the 3D view" width="100%" /> | <img src="docs/screenshots/v4.1/production/desktop-3d-lamp.webp" alt="Minimal Desk Lamp in the 3D view" width="100%" /> |

| Phone homepage | Phone catalog | Phone comparison | Phone 3D view |
|---|---|---|---|
| <img src="docs/screenshots/v4.1/production/phone-home.webp" alt="Homepage on a phone" width="100%" /> | <img src="docs/screenshots/v4.1/production/phone-catalog.webp" alt="Catalog on a phone" width="100%" /> | <img src="docs/screenshots/v4.1/production/phone-compare.webp" alt="Comparison on a phone" width="100%" /> | <img src="docs/screenshots/v4.1/production/phone-3d-earbuds.webp" alt="3D view on a phone" width="100%" /> |

| Admin dashboard, example data | Stock, example data |
|---|---|
| <img src="docs/screenshots/v4.1/admin-dashboard.webp" alt="Admin dashboard with totals, sales trend and low stock" width="100%" /> | <img src="docs/screenshots/v4.1/admin-stock-dialog.webp" alt="Dialog for changing the stock of several products" width="100%" /> |

Admin images are from a local copy with made-up customers and orders. The live shop has none.

Videos: [3D models](docs/media/v4.1/3d-models.mp4), [search and compare](docs/media/v4.1/search-and-compare.mp4), [homepage and cart](docs/media/v4.1/homepage-and-cart.mp4). Screenshots of [v4.0.0](docs/screenshots/v4/production) are kept for reference.

---

## New in `v4.1.0`

**Expanded Catalog & Immersive Commerce Experience.** See the [release notes](docs/releases/v4.1.0.md).

- **More to choose from:** 17 products in 9 families, eleven of them new. Another 15 stay hidden until their images exist.
- **Search that understands needs:** "bags for a 16 inch laptop", "waterproof speaker", "longer battery earbuds".
- **Comparison that fits the product:** its own values, shaded differences, and a recommendation only after the shopper says what matters.
- **Six products in 3D:** headphones, mug, tumbler, desk lamp, speaker and earbuds, with a lid, case and light that work.
- **Admin area:** dashboard, product options, stock history, orders, customers and roles, coupons, reviews, analytics and an activity log.

---

## 3D Experience

Introduced in `v4.0.0`, extended in `v4.1.0`. See the [release notes](docs/releases/v4.0.0.md) and the [implementation report](docs/reports/PREMIUM_MOTION_REPORT.md).

| Homepage, before and after | Scroll story, before and after |
|---|---|
| <img src="docs/screenshots/premium-3d-motion/compare-hero.webp" alt="Homepage in v3.1.0 on the left and v4.0.0 on the right" width="100%" /> | <img src="docs/screenshots/premium-3d-motion/compare-story.webp" alt="Product story in v3.1.0 on the left and v4.0.0 on the right" width="100%" /> |

Videos: [image to 3D](docs/media/premium-3d-motion/cinematic-hero.mp4), [scroll story](docs/media/premium-3d-motion/scroll-story.mp4), [product viewer](docs/media/premium-3d-motion/product-viewer.mp4)

**Studio Wireless Headphones** has a 3D model, built in code from the two product images (`buildHeadphones.js`), so there is no model file to download. The ceramic mug, travel tumbler, desk lamp, palm speaker and pocket earbuds have one too, built the same way. The other eleven products use images.

- **Homepage:** the product image appears first, then hands over to the 3D model in the same pose. On desktop, one and a half screens of scrolling move the camera to the cushion, headband and microphone, ending at the price and Add to cart. Scrolling itself is never slowed or captured, and "Skip to products" is always there.
- **Product page:** drag, swipe or use the arrow keys to turn; zoom, reset, full screen, and two hotspots that repeat what the catalog says.
- **Loading:** Three.js and GSAP load after the page has finished loading. Phones do not download them on the homepage. One canvas per page, drawn only when something changes.
- **Fallbacks:** images are used when WebGL is missing or lost, on low-powered devices, where the scene turns out to draw too slowly, and on the homepage when reduced motion is on.

Details: [motion system](docs/design/MOTION_DESIGN_SYSTEM.md) · [design system](docs/design/DESIGN_SYSTEM.md) · [3D assets](docs/design/3D_ASSET_GUIDE.md)

---

## Core Features

- **Discovery:** Hybrid natural-language search (`hybrid-local` with budgets, typos, synonyms, product families and measurements), content-based recommendations, recently viewed history, comparison of 2 to 4 products by family, and catalog-grounded demo assistant.
- **Storefront:** AI-generated product images in three sizes, Quick View modal, slide-over Cart Drawer, fullscreen gallery Lightbox, wishlist, reviews & ratings, server-validated coupons, order history, and in-memory `pdfkit` summaries.
- **Admin area:** Dashboard, products with options and images, inventory with history, orders, customers and roles, coupons, review moderation, notifications, analytics with CSV export, and an activity log.
- **Security & Reliability:** HS256 JWT + DB-backed RBAC, single-use SHA-256 password reset invalidation, integer-paise server pricing, atomic stock & coupon concurrency guards, MongoDB TTL distributed rate limiting (`RateLimitCounter`), Helmet 9 CSP, strict CORS, and `PAYMENT_MODE=disabled` safety.
- **PWA & Serverless:** Installable manifest, `sw.js` (`shopwise-static-v4`, strict private-API exclusions, Three.js excluded from precache), CSP-clean `/offline.html`, single-project Vercel Hobby (`bom1`), and `CRON_SECRET`-protected daily maintenance sweep.

### Live and switched off

| Live on the demo | In the code, switched off on the demo |
|---|---|
| Catalog, search, comparison, recommendations, 3D | Online payments (Razorpay): orders are cash on delivery, nothing is charged or shipped |
| Accounts, cart, coupons, orders, reviews, PDF summaries | Email (Resend): messages are listed for the administrator, not sent |
| Admin area with roles, stock history and activity log | Image uploads (Cloudinary) |
| Assistant that answers from the catalog | Answers from OpenAI, sign-in with Google |

---

## System Architecture

```mermaid
flowchart LR
    U["Customer / Admin"] --> CDN["Vercel Edge CDN<br/>(React 19 + Vite 8 + PWA)"]
    CDN -.->|"async lazy chunk"| WGL["Three.js PBR Scene & 360° Viewer<br/>(six products, built in code)"]
    CDN -->|"/api/*"| API["Express 5 Serverless Function<br/>(api/index.js · bom1 Mumbai)"]
    API --> SEC["Helmet 9 CSP · CORS · Sanitizer<br/>JWT · RBAC · Mongo Rate Limit"]
    SEC --> SVC["Discovery & Commerce Services<br/>Search · Recs · Orders · Coupons · PDF<br/>Admin · Stock history · Activity log"]
    SVC --> DB[("MongoDB Atlas M0<br/>shopwise-prod (Cached Pool)")]
    CRON["Vercel Cron (0 3 * * *)<br/>CRON_SECRET"] --> API
    SVC -.->|"disabled in demo"| OPT["Razorpay · Resend · Cloudinary<br/>Google OAuth · OpenAI"]
```

Detailed diagrams (24) live in [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md).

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
npm --prefix server run seed:products -- --apply   # Local MongoDB only; without --apply it just reports
npm run dev                             # API :5000 + Client :5173
```

```bash
npm run check          # Vite build + server/API syntax checks
npm test               # Client security & DB-outage (HTTP 503) tests
npm run test:server    # Server and Vercel serverless suites
npm run test:e2e:all   # 5 isolated Playwright E2E suites (temp MongoDB DBs)
npm run audit:lighthouse
npm run test:e2e:catalog   # Catalog, search, comparison and 3D models
npm run test:e2e:admin     # Admin area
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
│   ├── public/               # PWA manifest, sw.js, offline.html, icons, AI-generated WebP product images
│   └── src/
│       ├── components/       # admin, assistant, cart, common, product, three
│       ├── context/          # Auth, Cart, Compare, Motion, Theme, Toast, Wishlist
│       ├── pages/            # ProductDetails, Compare, OrderDetails, PasswordReset
│       ├── services/         # API client & Razorpay loader
│       └── utils/            # Images and 3D models, money format, comparison, options
├── server/                   # Express 5 API (config, controllers, middleware, models, routes, services, scripts, tests)
├── e2e/                      # Isolated Playwright runner, 10 suites & Lighthouse audit
├── docs/                     # assets, architecture, api, guides, design, security, testing, portfolio, releases, reports, screenshots, archive
├── README.md · CHANGELOG.md · CONTRIBUTING.md · SECURITY.md · LICENSE
└── vercel.json · Dockerfile · docker-compose.yml · render.yaml (legacy)
```

---

## Security & Documentation

- **Security Policy:** [`SECURITY.md`](SECURITY.md) · [`docs/security/V2_SECURITY_REPORT.md`](docs/security/V2_SECURITY_REPORT.md)
- **Full Documentation Hub:** [`docs/README.md`](docs/README.md)
- **Design & 3D Docs:** [`CREATIVE_DIRECTION.md`](docs/design/CREATIVE_DIRECTION.md) · [`MOTION_DESIGN_SYSTEM.md`](docs/design/MOTION_DESIGN_SYSTEM.md) · [`3D_ASSET_GUIDE.md`](docs/design/3D_ASSET_GUIDE.md) · [`ASSET_LICENSES.md`](docs/design/ASSET_LICENSES.md)
- **Release & Reports:** [`v4.1.0.md`](docs/releases/v4.1.0.md) · [`V4.1_RELEASE_REPORT.md`](docs/reports/V4.1_RELEASE_REPORT.md) · [`V4.1_RELEASE_READINESS.md`](docs/reports/V4.1_RELEASE_READINESS.md) · [`v4.0.0.md`](docs/releases/v4.0.0.md) · [`PREMIUM_MOTION_REPORT.md`](docs/reports/PREMIUM_MOTION_REPORT.md) · [`v3.0.0.md`](docs/releases/v3.0.0.md) · [`V3_PRODUCTION_RELEASE_REPORT.md`](docs/reports/V3_PRODUCTION_RELEASE_REPORT.md) · [`3D_PERFORMANCE_REPORT.md`](docs/testing/3D_PERFORMANCE_REPORT.md)
- **Career Resources:** [`CAREER_PORTFOLIO.md`](docs/portfolio/CAREER_PORTFOLIO.md) · [`INTERVIEW_PREPARATION.md`](docs/portfolio/INTERVIEW_PREPARATION.md) · [`DEMO_SCRIPT.md`](docs/portfolio/DEMO_SCRIPT.md)

---

## Known Limitations

- v4.0.0 and v4.1.0 were tested in Chromium, Firefox and WebKit and with emulated phones, not on physical phones or in Safari itself.
- Six of seventeen products have a 3D model. They are illustrations built from AI-generated images, not scans.
- A forgotten password cannot be reset on the live shop, because email is switched off. Product images cannot be uploaded there either.
- WebKit, the engine of Safari: leaving the homepage at the moment its 3D code loads can put a script error in the console. The next page works.
- The six original products show "Not listed" for values that only newer products have.
- Optional third-party integrations (Razorpay keys, Resend email, Cloudinary uploads, Google OAuth, paid OpenAI) remain disabled on the public demo.
- `ceramic-pour-over-mug-2.webp` is a clean macro crop of the original mug studio shot due to earlier image-API quota limits.
- Vercel Preview and Production share two secrets (`JWT_SECRET`, `CRON_SECRET`). Previews have no database; the secrets are to be separated before one is added.
- Free-tier serverless cold starts can occur after idle periods on Vercel Hobby.

---

## Author & License

**Avani D Poojary** — GitHub: [@Avani02d](https://github.com/Avani02d) · Live: [shopwise-plus.avanidpoojary.tech](https://shopwise-plus.avanidpoojary.tech)

Licensed under the [MIT License](LICENSE).
