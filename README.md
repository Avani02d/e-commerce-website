![Shopwise+: a full-stack shop with search that understands needs, and products in 3D](docs/assets/banner.webp)

# Shopwise+

[![CI](https://github.com/Avani02d/e-commerce-website/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Avani02d/e-commerce-website/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Avani02d/e-commerce-website?color=1b1a19)](https://github.com/Avani02d/e-commerce-website/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-1b1a19)](LICENSE)

Shopwise+ is a complete online shop: storefront, API, database and admin area. It deals with two problems of shopping online. People know what they need, but not what it is called, and a flat picture says little about an object. So the search understands "bags for a 16 inch laptop", the comparison explains its advice, and six products can be turned in 3D.

**[Open the live shop](https://shopwise-plus.avanidpoojary.tech)** · [Latest release](https://github.com/Avani02d/e-commerce-website/releases/latest) · [Setup](docs/guides/SETUP.md) · [Architecture](docs/architecture/ARCHITECTURE.md) · [Documentation](docs/README.md)

It is a demonstration. Orders are cash on delivery; nothing is charged or shipped.

## A look at it

| Homepage | Catalog |
|---|---|
| ![Homepage with the headphones in 3D](docs/screenshots/v4.1/production/desktop-home.webp) | ![Catalog with filters](docs/screenshots/v4.1/production/desktop-catalog.webp) |
| **Product page** | **3D view** |
| ![Product page of the Trail Grip Sneakers](docs/screenshots/v4.1/production/desktop-product.webp) | ![Headphones in the 3D view](docs/screenshots/v4.1/production/desktop-3d-headphones.webp) |
| **Comparison** | **Admin area, example data** |
| ![Comparison of two sneakers](docs/screenshots/v4.1/production/desktop-compare.webp) | ![Admin dashboard with totals and sales](docs/screenshots/v4.1/admin-dashboard-top.webp) |

<p>
  <img src="docs/screenshots/v4.1/production/phone-home.webp" alt="Homepage on a phone" width="220">
  <img src="docs/screenshots/v4.1/production/phone-3d-earbuds.webp" alt="Earbuds in the 3D view on a phone" width="220">
</p>

Videos: [3D models](docs/media/v4.1/3d-models.mp4), [search and comparison](docs/media/v4.1/search-and-compare.mp4), [homepage and cart](docs/media/v4.1/homepage-and-cart.mp4)

## Features

**Finding**
- Search in everyday language, with budgets, sizes, features and typing mistakes
- Recommendations from what a visitor looked at, and similar products
- Comparison of two to four products, with advice only after the shopper says what matters

**Looking**
- Six 3D models, built in code, with a lid, a case and a lamp that work
- A homepage that moves with scrolling, and stays still for people who prefer that

**Buying**
- Wishlist, cart, coupons, reviews and order history
- Cash on delivery checkout, as a simulation
- Installable as an app, usable with a keyboard and on small screens

**Running the shop**
- Products with options, stock with history, orders, customers and roles
- Coupons, reviews, analytics with export, and an activity log

## How it works

```mermaid
flowchart LR
    B["Browser"] --> C["React client<br/>on Vercel's network"]
    C -->|"/api"| F["Vercel function"]
    F --> E["Express API<br/>routes, rules, services"]
    E --> D[("MongoDB Atlas")]
    J["Daily job"] --> F
    E -.->|"switched off"| O["Razorpay, Resend, Cloudinary,<br/>Google sign-in, OpenAI"]
```

Client and API are one project with one address. Vercel delivers the built client and passes everything under `/api` to one function, which runs the same Express app as the local server. The API makes every decision about prices, stock and access. More in the [architecture](docs/architecture/ARCHITECTURE.md) and the [database](docs/architecture/DATABASE.md) pages.

| Area | Built with |
|---|---|
| Client | React 19, React Router 7, Vite 8 |
| 3D and motion | Three.js, GSAP |
| API | Node.js 22, Express 5, Mongoose 9 |
| Accounts | JWT, bcrypt |
| Tests | Node's test runner, Playwright, Lighthouse |
| Hosting and CI | Vercel, MongoDB Atlas, GitHub Actions |

## Engineering notes

- **Orders:** the server calculates in whole paise and ignores prices from the browser.
- **Stock:** checking and taking the last item is one database step, so it cannot be sold twice.
- **Roles:** read from the database on every request. Taking a role away works at once.
- **Request limits:** counted in the database, so they hold across all copies of the function.
- **Changes to live data:** scripts report first, can be repeated safely, and come with a tested [backup and way back](docs/guides/BACKUP_AND_ROLLBACK.md).
- **3D:** loaded only when needed. Without WebGL, on slow devices or with reduced motion on the homepage, a picture stays.

## Quick start

You need Node.js 22 or newer, and MongoDB 8 or Docker.

```bash
git clone https://github.com/Avani02d/e-commerce-website.git
cd e-commerce-website
npm ci && npm ci --prefix client && npm ci --prefix server
cp server/.env.example server/.env       # then replace JWT_SECRET
cp client/.env.example client/.env
docker compose up -d mongo               # if MongoDB is not running
npm --prefix server run seed:products -- --apply
npm run dev                              # http://localhost:5173
```

```bash
npm run check                            # build and syntax
npm test                                 # client, and behaviour without a database
```

The server and browser tests need a database: see [Testing](docs/guides/TESTING.md).

## Structure

```text
api/       entry point for Vercel
client/    React app: components, pages, context, hooks, styles
server/    Express API: routes, controllers, services, models, scripts, tests
e2e/       browser tests and Lighthouse
assets/    briefs and import tool for the product pictures
docs/      guides, architecture, releases, reports
```

## Measured at the release of v4.1.0

These are results of 1 January 2027, not live values.

| What | Result |
|---|---|
| Live catalog | 17 products, 6 of them in 3D |
| Automated tests | 314 passed |
| Checks on the live shop | 28 of 28 |
| Protected routes that refuse visitors | 56 of 56 |
| Database indexes | 41 of 41 present |
| Lighthouse performance | 99 to 100 |
| Accessibility, best practices, SEO | 100 |

How they were measured: [release report](docs/reports/V4.1_RELEASE_REPORT.md).

## What is live

| Live | In the code, switched off |
|---|---|
| Catalog, search, comparison, recommendations, 3D | Online payments (Razorpay) |
| Accounts, cart, coupons, orders, reviews | Email (Resend), so no password reset |
| Admin area | Image uploads (Cloudinary) |
| Assistant with answers from the catalog | Sign-in with Google, answers from OpenAI |

## Known limitations

- Tested in Chromium, Firefox and WebKit, but not on real phones or in Safari itself.
- In WebKit, leaving the homepage while 3D code loads can cause a script error in the console. The next page works.
- The 3D models are illustrations, not scans. Products and specifications are fictional, and the product pictures are AI-generated.
- The six oldest products lack some values in comparisons.
- The first request after a quiet period can be slow on the free plans.

## Contributing and license

Contributions are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems [privately](SECURITY.md). The code is under the [MIT License](LICENSE); pictures, fonts and libraries are listed in [asset licenses](docs/design/ASSET_LICENSES.md).

Made by **Avani D Poojary**, [@Avani02d](https://github.com/Avani02d).
