# Shopwise+ v3.0.0 — Career Portfolio & Resume Kit

**Live Website:** https://shopwise-plus.avanidpoojary.tech *(Vercel Hobby `bom1` + MongoDB Atlas M0)*  
**GitHub Repository:** https://github.com/Avani02d/e-commerce-website  
**Release:** `v3.0.0` · **License:** MIT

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
> • **Original Three.js 3D product experience:** Procedural PBR **Studio Wireless Headphones** matching our studio photography, scroll-driven catalog storytelling, and an interactive 360° viewer (`OrbitControls`, zoom, pause, reset, fullscreen, WebGL fallbacks & reduced-motion support).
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
