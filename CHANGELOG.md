# Changelog

## Unreleased

Repository and documentation only. The shop works as in v4.1.0.

### Added
- Pages for configuration, testing, troubleshooting, backup and rollback, database, and security. A code of conduct.

### Changed
- README rewritten, with a new banner. Setup, deployment and maintenance guides describe the present hosting.
- Finished plans and old reports moved to `docs/archive/`.
- Test files named after sprints have descriptive names. Browser tests no longer write into `docs/screenshots/`.
- `npm run check:server` finds the files by itself; 41 were missing from the old list.
- Packages declared as `latest` have a version range. Installed versions are the same.
- GitHub's checks run once per pull request and once on `main`.

### Removed
- Four unused icons, one unused import, one unused setting in `client/.env.example`, five duplicate pictures.

## [v4.1.0] Expanded Catalog & Immersive Commerce Experience — Released & Live (2027-01-01)

### Added
- Catalog of 32 fictional demo products in 9 families (26 new), with typed specifications. New products stay out of the live shop until all their images exist.
- Search understands product families, laptop sizes, battery life, capacity and features, and says what it understood.
- Comparison by family: shaded differences, "differences only", advantages and drawbacks taken from values, a match for the shopper's own priorities, links that can be shared.
- Every suggested search is tested against the products on sale.
- Release notes, rehearsed migration guide, screenshots and videos for v4.1.0.
- Filters by type and budget, 12 products at a time, similar products with a cheaper and a dearer choice.
- Images for the first eleven new products, three each. The other 15 stay out of the shop.
- Prompts, manifest and import tool for 78 product images (`assets/product-images`).
- 3D models of the Ceramic Pour-Over Mug, Insulated Travel Tumbler, Minimal Desk Lamp, Palm Bluetooth Speaker and Pocket Wireless Earbuds, built from their product images. The lamp's light and shade, the tumbler's lid and the earbuds' case can be operated.
- Homepage showcase of four products, moved only by the visitor.
- Motion that shows what changed: department pictures follow the cursor, new products arrive as a group, the photo shrinks into the comparison tray, quantities and totals roll. All of it is instant with reduced motion.
- Admin area rebuilt: dashboard, product editor with options and several images, inventory with history, customers and roles, orders, coupons, reviews, notifications, analytics and an activity log.
- Products can have options (colour, size) with their own price, stock and SKU. They can be drafts or archived.
- Every administrator action is recorded with who did it and what changed.
- `npm run test:e2e:admin`: the admin area in a browser.
- `npm --prefix server run indexes` lists missing database indexes and creates them with `--apply`. Vercel does not create them.
- `npm --prefix server run counts` fingerprints every collection, to prove that a restore or a release changed nothing.
- Release, backup and rollback guide (now `docs/archive/v4.1/RELEASE_V4.1.md`). Device checklist: `docs/testing/DEVICE_CHECKLIST_V4.1.md`.
- `addProducts.js` adds only missing finished products and never touches existing ones; `undoProducts.js` removes unused ones again. `checkIndexes.js` compares the indexes without writing.
- A test reads every administrator route from the code and tries each as visitor, shopper, former administrator and administrator.
- The image import reports studio pictures with a tinted background or too little space around the product.

### Changed
- The database decides an account's role on every request, so a role change applies at once.
- Admin requests have their own rate limit (1200 per 15 minutes), separate from the shop's.
- Reports cover whole UTC days.
- `seed:products` only reports unless `--apply` is given, and refuses other computers' databases without their name.
- `make:admin` only reports on other databases unless `--apply` and the database name are given, and changes nothing but the role.
- Product views are counted by a separate request, once per visit, instead of on every read.
- Product images are described as AI-generated in the shop and the documents.
- Product cards fetch the photo size that fits: smaller files on phones, a sharper one for the large homepage photo.
- The clickable points on 3D models are light in dark mode too, so they can be seen.
- Recommendations say "Others have ordered this" instead of "Frequently ordered", which was shown after one order.

### Fixed
- Percentage coupons above 100% could be created by editing one.
- Overlapping changes to one cart no longer lose a change or answer with an error.
- Amounts with paise show two decimals, ₹629.10 instead of ₹629.1. The shop and the API each have one money format.
- Cancelling an order mentions an email to the customer only when emails are really sent.
- A suggested search found nothing among the products on sale.
- The assistant button covered the footer's last line on wide screens.

## [v4.0.0] Cinematic Commerce Experience — Released & Live (2026-12-27)

### Added
- Cinematic hero: the product image hands over to the 3D model in the same pose; camera and light follow the cursor slightly.
- Desktop scroll story in one shared 3D scene: cushion, headband, microphone, then price and Add to cart. "Skip to products" and "Skip to main content" links.
- 3D viewer: arrow keys, turn buttons, eased zoom and reset, two hotspots, and gestures that leave page scrolling alone. `?view=3d` opens it directly.
- Motion for card photos, card-to-product navigation, gallery, filters, search, wishlist, add to cart, drawers, dialogs, compare, checkout, order tracking, messages and theme switching.
- `e2e/motion.e2e.mjs`: 21 animation, interaction, fallback, clean-up, focus and layout checks (`npm run test:e2e:motion`).
- `e2e/browsers.e2e.mjs`: the shopping journey in Chromium, Firefox and WebKit, plus an emulated Pixel 7 and iPhone 14 (`npm run test:e2e:browsers`).
- Both suites run in GitHub Actions, and failures appear as annotations on the run.
- `gsap` and `@gsap/react`.

### Changed
- Headphones model rebuilt from the product images; a lighter version is used on touch devices.
- New visual system: studio grey, graphite and espresso, with copper for active states only. Products are shown without card boxes.
- Homepage headline is now "Headphones for studying and calls."
- Manrope is self-hosted; no requests to Google Fonts.
- Service worker cache is `shopwise-static-v4`.
- The 3D scene is built in short steps and its shaders compile in parallel, so the page stays responsive meanwhile.
- The homepage times the 3D scene before showing it. Slow devices get fewer pixels and no moving shadow, or keep the image.
- Page titles are plain labels, and search explains matches in everyday words.
- The compare tray only appears on pages where products are browsed.

### Fixed
- Homepage used two WebGL canvases at once on desktop and tablet; it now uses one.
- Dialogs, the cart, the mobile menu and the full-size photo keep keyboard focus inside and return it on close.
- Assistant button no longer covers the buy bar on phones; the compare tray no longer covers checkout.
- Catalog toolbar and product page no longer move while loading on phones.
- Leaving a page while 3D is still being set up releases everything it had created.
- The service worker finishes saving a file before it goes to sleep.

### Removed
- `ProductScene.jsx`, `StoryShowcase.jsx`, decorative numbering, uppercase labels, and shop copy that mentioned databases or environment variables.

### Verified
- Live Lighthouse: performance 99 to 100 on phones and 100 on desktop; accessibility, best practices and SEO 100; no layout shift.

## [v3.1.0] — Released (2026-12-26)
- **Improved:** Tightened hero spacing (`max-height: 440px`) so `Selected goods` starts naturally above the fold on `1366×768` and `1440×900` displays.
- **Changed:** Removed duplicate `Cart 0` link from `<nav>` (single Cart Drawer button with badge count); search icon routes to `/products?focus=search`.
- **Fixed:** Rewrote recommendation scoring (`0.50` category + `0.30` tags + `0.20` text; `0.08` price only when overlap exists) with `SIMILAR_THRESHOLD = 0.22` — Headphones returns `0` unrelated items, Canvas Tote returns `Compact Laptop Sleeve (0.641)`.
- **Removed:** Developer-facing UI labels (`Mode: hybrid-local`, `Keyword match`, `Viewed N time(s)`, `Content-based picks`, `Details straight from the catalog`), duplicate heart icon on product details, and empty-state review filter dropdowns.
- **Improved:** Dropped redundant WebGL probe context and switched to `powerPreference: "default"` + `failIfMajorPerformanceCaveat: false` (static fallback preserved).
- **Improved:** Immediate `Searching…` feedback before debounce resolves and improved dark-mode `--muted` contrast (`#b3afa9`).
- **Verified:** `128 / 128` local checks, live security probes (`401`/`503`), and live Vercel `bom1` Lighthouse **`100` A11y · `100` BP · `100` SEO · `0 ms` TBT** across all 5 audited pages (`95–97` Performance).

## [v3.0.0] — Released & Live (2026-12-26)

### Added
- **Editorial 3D Hero (`ProductScene.jsx`):** Progressive Three.js showcase of the actual catalog **Studio Wireless Headphones** built via procedural PBR geometry (`buildHeadphones.js`, `RoomEnvironment` IBL, micro-grain leatherette bump texture, baked radial contact shadow) fading cleanly over an eager WebP poster.
- **Interactive 360° Product Viewer (`ProductModelViewer.jsx`):** `Images | 3D view` tab switcher on `Studio Wireless Headphones` featuring drag/touch `OrbitControls`, zoom `+/−`, pause/play auto-rotate, reset view, fullscreen expand, and automatic static fallback on WebGL failure.
- **Scroll-Driven Product Storytelling (`StoryShowcase.jsx`):** Natural scroll progress transitions camera framing and reveals live MongoDB catalog specs (`01 / 02 / 03`) with zero scroll hijacking.
- **Motion Preferences (`MotionContext.jsx`):** Automatic OS `prefers-reduced-motion` support plus persistent footer **`Motion: Full / Reduced`** toggle.
- **AI-Generated Product Images (`client/public/images/products/`):** 13 optimized WebP assets (`490.5 KB` total; 12 distinct renders + 1 macro crop) with idempotent DB script (`server/scripts/attachProductImages.js`).
- **Interactive Storefront Upgrades:** Quick View modal, slide-over Cart Drawer, fullscreen product gallery Lightbox, toast notifications (`aria-live="polite"`), unified collapsible `AdminSidebar` across all 6 admin views, and restrained `±2.25°` desktop CSS 3D card tilt.
- **Repository & Community Standards:** Structured `docs/` hub (`docs/README.md`, `docs/archive/`), semantic `client/src/components/{admin,assistant,cart,common,product,three}/` and `client/src/pages/`, `CONTRIBUTING.md`, `SECURITY.md`, GitHub issue/PR templates, `dependabot.yml`, redesigned `banner.svg`, and `1280×640` `social-preview.png`.

### Changed
- Adopted single Swiss-modern typeface **`Manrope`** (`400–700`) and restrained warm-ivory / near-black / burnt-terracotta (`#F5F3EE` / `#141414` / `#B85C39`) and deep-charcoal / copper (`#101010` / `#F4F1EB` / `#D98A63`) color system.
- Redesigned shopping assistant trigger and panel copy to match the editorial system while preserving catalog-grounded demo behavior.
- Bumped PWA service worker cache to `shopwise-static-v3` (Three.js chunks excluded from precaching) and excluded `images/` from `vercel.json` SPA rewrites.
- Updated dependencies via Dependabot PRs `#5`–`#10` (`helmet 9.0.0`, `concurrently 10.1.0`, `@vitejs/plugin-react 6.4.0`, `server-minor-patch`, `actions/checkout@v7`, `actions/setup-node@v7`).

### Improved
- Decoupled eager hero WebP poster from `React.lazy` and removed global `hero-editorial.webp` preload — achieved live Vercel `bom1` Lighthouse Performance **`100` Desktop / `97` Mobile Home / `94` Mobile Catalog / `96` Mobile Mug / `96` Mobile 3D Headphones** (`0–60 ms` TBT, `0–0.092` CLS).
- Resolved `StoryShowcase` inactive-step color contrast and semantic footer heading order (`h2`) for `100` Accessibility compliance.
- Eliminated horizontal overflow across all 8 tested viewports (`320`, `375`, `390`, `414`, `768`, `1024`, `1366`, `1920px`).

### Removed
- Generic hero stat pills, floating caption overlay card, repetitive uppercase eyebrow labels, glowing sparkle chatbot styling, literal markdown backticks in UI copy, dual-font cliché (`Playfair Display`), dead JSX (`{onQuickView && null}`), and 5 unused icon imports in `App.jsx`.

## [v2.1.0] — Released (2026-12-26)
- Migrated primary cloud hosting from Render Free to **Vercel Hobby** (`https://shopwise-plus.vercel.app`, `bom1` Mumbai) with cached MongoDB connection pooling, atomic TTL-backed distributed rate limiting (`RateLimitCounter`), `CRON_SECRET` daily sweep, and `145/145` passing QA checks.

## [v2.0.0] — Released (2026-12-25)
- Added hybrid natural-language search, personalized recommendations, 2–4 item comparison, reviews & moderation, integer-paise coupons, Google OAuth RS256 JWKS verification, admin analytics & CSV export, `pdfkit` order summaries, durable email outbox & password reset, image upload validation, `PAYMENT_MODE=test`, and installable PWA.

## [v1.0.0] — Released (2026-12-24)
- Initial hardened MERN e-commerce MVP deployed on Render Free + MongoDB Atlas M0 with MIT License, server-authoritative order-first payments (`PAYMENT_MODE=disabled`), COD reservation separation, and catalog-aware AI demo fallback.
