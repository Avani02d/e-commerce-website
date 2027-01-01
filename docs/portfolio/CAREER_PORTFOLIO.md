# Shopwise+ — Career Portfolio & Resume Kit

**Live Website:** https://shopwise-plus.avanidpoojary.tech *(Vercel Hobby `bom1` + MongoDB Atlas M0)*  
**GitHub Repository:** https://github.com/Avani02d/e-commerce-website  
**Release:** `v4.1.0` · **License:** MIT

---

## v4.1.0, Intelligent Product Discovery & Immersive Shopping

**Title:** Shopwise+: full-stack shop with search by need, comparison by product type and 3D products

**Short description:** Full-stack shop (React 19, Express 5, MongoDB Atlas, Vercel) that understands requests such as "bags for a 16 inch laptop", compares products by what matters for their type, and lets visitors turn and operate six of them in 3D.

**Resume bullets**

- Designed one typed definition of nine product families that drives search, comparison, product pages and data import, so the four cannot disagree.
- Built search that turns everyday requests into requirements on size, battery life, capacity and price, without a paid AI service, and tells the shopper what it understood.
- Built a comparison that recommends a product only after the shopper states priorities, and shows the calculation.
- Modelled six products in code with Three.js, each 1 to 3 kB compressed and loaded only when opened, with a lamp, lid and case that work.
- Wrote a data migration that reports before it writes, never changes prices, stock or orders, and can be repeated and undone; rehearsed it on v4.0.0 data, then used it on the live database without changing an existing record.
- Built an admin area for products, stock, orders, coupons, reviews and roles with an activity log; the database decides the role on every request, and a test tries all 50 administrator routes as each kind of user.
- Kept live Lighthouse performance at 98 or more on phones and 100 or more on desktop with almost three times as many products.

**LinkedIn draft**

> Most shops let you filter by category. I wanted mine to understand "bags for a 16 inch laptop".
>
> Shopwise+ now turns requests like that into requirements and checks them against the products. If you compare two, it first asks what matters to you. Only then does it recommend one, and it shows why.
>
> You can also open the earbuds' case and switch on the lamp in 3D.
>
> Behind it is an admin area for stock, orders, coupons and roles. Every change is logged, and a test tries each of its 50 routes as visitor, shopper and former administrator.
>
> Live: https://shopwise-plus.avanidpoojary.tech
> Code: https://github.com/Avani02d/e-commerce-website
> (Demo shop: the products are fictional, their images are AI-generated, and online payments are switched off.)

**Say what is live.** Live: catalog, search, comparison, 3D, accounts, cash on delivery orders, reviews, coupons, admin area. In the code and tested, but switched off: Razorpay payments, emails, Cloudinary uploads, Google sign-in, OpenAI answers. There are no real customers or sales.

## v4.0.0, Cinematic Commerce Experience

**Title:** Shopwise+: full-stack shop with a cinematic 3D product experience

**Short description:** Full-stack shop (React 19, Express 5, MongoDB Atlas, Vercel) where the product image turns into a 3D model that visitors explore by scrolling or dragging, with images wherever 3D would be slow or unwanted.

**Resume bullets**

- Built an image-to-3D product hero and scroll story with Three.js and GSAP that never takes over page scrolling and falls back to images on phones, slow graphics, reduced motion or missing WebGL.
- Cut main-thread blocking during 3D start-up from about 150 ms to about 10 ms in fresh-browser traces by finding a synchronous shader wait inside three.js, compiling in parallel and building the scene in short steps. The rendered image stayed identical.
- Reached live Lighthouse performance of 99 to 100 on phones and 100 on desktop, raised the catalog from 91 to 98 on phones in like-for-like local tests, and brought layout shift to zero on all measured pages, with accessibility, best practices and SEO at 100.
- Added browser tests for motion, 3D clean-up, fallbacks and keyboard use, and ran the shopping journey in Chromium, Firefox and WebKit in GitHub Actions.

**LinkedIn draft**

> I rebuilt the front of Shopwise+, my full-stack shop. The headphones start as an image, then become a 3D model you can walk around by scrolling.
>
> The hard part was not the 3D but keeping the page fast. One hidden shader wait froze the page for about 120 ms. Finding and removing it taught me more than building the model did.
>
> If your device is slow or you prefer less motion, you get the images. The shop works the same.
>
> Live: https://shopwise-plus.avanidpoojary.tech
> Code: https://github.com/Avani02d/e-commerce-website
> (Demo shop: online payments are switched off.)

The v3.0.0 material below describes the version before this one.

---

## Professional Project Title
**Shopwise+ — Editorial 3D E-Commerce Platform, AI Discovery & Serverless PWA**

## Short Resume Description
Full-stack serverless e-commerce platform and installable PWA (React 19, Vite 8, Three.js, Express 5 on Vercel `bom1`, MongoDB Atlas) combining an original procedural 3D product hero, interactive 360° viewer, scroll-driven storytelling, hybrid natural-language search, server-authoritative order-first checkout, distributed MongoDB rate limiting, and admin analytics.

## Four Strong Resume Bullet Points
- Engineered an **editorial 3D storefront** using React 19, Vite 8, and lazy-loaded **Three.js** featuring an original procedural PBR headphone model (`LatheGeometry`, bump-mapped `CanvasTexture`, `RoomEnvironment` IBL, baked contact shadow), scroll-driven catalog storytelling, and an interactive 360° viewer (`OrbitControls`, zoom, pause, reset, fullscreen) — keeping initial JS at **`107.03 kB` gzip** with **zero Three.js bytes** on non-3D routes.
- Achieved **`100` Desktop / `97` Mobile Home / `94` Mobile Catalog / `96` Mobile 3D Product Detail** live Lighthouse Performance on Vercel Edge (`bom1`, `30 ms` TTFB, `0–60 ms` TBT, `0–0.092` CLS) by decoupling eager WebP LCP posters from `React.lazy`, deferring WebGL mounting until near-viewport post-paint idle, skipping hero WebGL on narrow touch mobile, and honoring `prefers-reduced-motion` with a footer toggle.
- Architected a **serverless Express 5 + MongoDB Atlas commerce engine** with cached connection pooling, atomic TTL-backed distributed rate limiting (`RateLimitCounter`), `CRON_SECRET`-protected daily maintenance sweeps, integer-paise server pricing, concurrent-safe coupons, atomic stock reservations, HS256 JWT + DB-backed RBAC, and RS256 Google OIDC JWKS verification.
- Built **AI-assisted discovery, operations & QA automation**: hybrid natural-language search (`hybrid-local`), personalized recommendations, 2–4 item comparison, prompt-injection-guarded demo assistant, aggregation-based admin analytics, formula-safe CSV export, in-memory `pdfkit` summaries, **`128 / 128` automated + isolated Playwright E2E checks**, live non-destructive QA, and **`0` high/critical production vulnerabilities**.

## Technology Stack
- **Frontend & 3D:** React 19.3, Vite 8.4, React Router 7.18, `Manrope`, Three.js (`OrbitControls`, `RoomEnvironment`), CSS custom properties, PWA (`sw.js` v3)
- **Backend & Security:** Node.js 22+, Express 5.3 (Vercel serverless + local Node), Mongoose 9.13, `pdfkit`, Helmet 9, CORS, MongoDB TTL rate limiting, `bcryptjs`, `jsonwebtoken`
- **Database & Cloud:** MongoDB Atlas M0 (`shopwise-prod`), Vercel Hobby (`bom1` Mumbai), GitHub Actions CI (`checkout@v7`, `setup-node@v7`), Dependabot

## LinkedIn Release Announcement (Draft — Do Not Auto-Publish)

> Excited to share **Shopwise+ `v3.0.0`** — an editorial 3D upgrade to my full-stack serverless e-commerce platform!
>
> • **Original Three.js 3D product experience:** Procedural PBR **Studio Wireless Headphones** matching our product images, scroll-driven catalog storytelling, and an interactive 360° viewer (`OrbitControls`, zoom, pause, reset, fullscreen, WebGL fallbacks & reduced-motion support).
> • **Performance-first 3D:** Deferred WebGL mounting, decoupled eager WebP poster, and zero Three.js bytes on catalog/cart/admin routes — cutting mobile blocking time by **98%** (`1,000 ms → 20 ms`).
> • **Live Vercel (`bom1`) Lighthouse:** **`100` Desktop** (`0.7 s` LCP, `0 ms` TBT) · **`97` Mobile Home** (`2.2 s` LCP) · **`96` Mobile 3D Product Detail** (`0 ms` TBT, `0.01` CLS) · **`94` Mobile Catalog**.
> • **Full-stack security & reliability:** Express 5 serverless API, MongoDB Atlas cached pooling, atomic TTL rate limiting, server-authoritative pricing & coupons, `pdfkit` summaries, **`128/128`** automated + isolated Playwright E2E checks, and **`0` high/critical vulnerabilities**.
>
> Live Demo: https://shopwise-plus.avanidpoojary.tech  
> GitHub: https://github.com/Avani02d/e-commerce-website  
> *(Public demo note: online payments are intentionally disabled.)*
>
> #React #ThreeJS #WebGL #FullStack #NodeJS #Express #MongoDB #Vercel #Serverless #WebPerformance #PWA #Playwright

## LinkedIn Projects Section Description
Shopwise+ `v3.0.0` is an AI-assisted serverless e-commerce platform and installable PWA featuring an original Three.js procedural 3D hero, interactive 360° product viewer, scroll-driven product storytelling, hybrid natural-language search, content-based recommendations, server-authoritative checkout & concurrency controls, admin analytics, and `100` Desktop / `97` Mobile live Lighthouse performance on Vercel (`bom1`).
