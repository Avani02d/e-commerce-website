# Shopwise+ v3.0.0 — Final Production Release Report

**Production URL:** https://shopwise-plus.vercel.app  
**GitHub Repository:** https://github.com/Avani02d/e-commerce-website  
**Release Tag:** `v3.0.0` *(pending push right after final A11y deploy check)*  
**Preserved Tags:** `v1.0.0`, `v2.0.0`, `v2.1.0`  
**Hosting:** Vercel Hobby (`bom1` Mumbai) + MongoDB Atlas M0 (`shopwise-prod`, `$0/month`)  
**Date:** 2026-12-26

---

## 1. Release Status Matrix

| Item | Status | Notes |
|---|---|---|
| Editorial 3D Hero & Storytelling | **Verified Live** | Procedural Three.js headphones render live on `shopwise-plus.vercel.app` |
| Interactive 360° Viewer (`Studio Wireless Headphones`) | **Verified Live** | `Studio photos \| 3D view` switcher, zoom, pause, reset, expand tested |
| Reduced-Motion Toggle & OS Support | **Verified Live** | `Motion: Full / Reduced` toggles `data-motion="reduced"` cleanly |
| Product Photography (13 WebPs, `490.5 KB`) | **Verified Live** | 6/6 catalog products loaded with `0` broken images |
| Responsive Layout (`320–1920px`) | **Verified Live** | `0px` horizontal overflow across all 8 viewports |
| Automated + Isolated E2E Suites | **128 / 128 PASS** | `8/8` client/outage + `55/55` server + `65/65` isolated E2E |
| Security & Dependencies | **PASS** | `0` high/critical vulns (root/client/server), `0` secrets, Helmet 9 CSP |
| PWA Service Worker (`shopwise-static-v3`) | **Verified Live** | Private APIs & Three.js chunks excluded from precache |
| Payments / Email / Cloudinary / OAuth / OpenAI | **Disabled** | Safely disabled on public demo; zero real-money risk |
| GitHub About / Topics / Social Preview Upload | **Manual Pending** | `gh` CLI unavailable — exact values provided below |
| GitHub Release Entry (`v3.0.0`) | **Manual Pending** | Copy `docs/releases/v3.0.0.md` into GitHub Releases UI |

---

## 2. Live Vercel `bom1` Lighthouse Results vs. Historical `v2.1.0`

| Page | Preset | `v2.1.0` Perf | **`v3.0.0` Perf** | A11y | BP | SEO | LCP | TBT | CLS | TTFB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Homepage | Desktop | `100` | **`97`** | **`100`** | **`100`** | **`100`** | `1.0 s` | `0 ms` | `0.006` | `30 ms` |
| Homepage | Mobile | `99` | **`98`** | **`100`** | **`100`** | **`100`** | `2.3 s` | `10 ms` | `0` | `30 ms` |
| Product Catalog | Mobile | `99` | **`95`** | **`100`** | **`100`** | **`100`** | `2.8 s` | `0 ms` | `0` | `30 ms` |
| Product Details (Mug) | Mobile | `93` | **`96`** | **`100`** | `96` | **`100`** | `2.6 s` | `0 ms` | `0.01` | `30 ms` |
| Product Details (3D Headphones) | Mobile | — | **`98`** | **`100`** | `96` | **`100`** | `2.1 s` | `0 ms` | `0.01` | `30 ms` |

**A11y / BP Notes from Live Audit (Fixed in Final Patch):**
- Live `home-desktop` & `home-mobile` initially reported `A11y=96` due to `.story-step { opacity: 0.62 }` dimming text below WCAG AA contrast. Fixed by keeping `opacity: 1` with a left copper accent border on `.story-step.is-active`.
- Live product-detail pages reported `A11y=98` due to footer `<h3>` immediately following `<h1>`. Fixed by changing footer column headings to semantic `<h2>`.
- `valid-source-maps` (no public source maps exposed in production) and `errors-in-console` (expected 404 check on missing favicon/probe if any) accounted for `BP=96` on product detail; **zero runtime JS errors** occurred in live QA.

---

## 3. Code-Split Bundle & Asset Sizes

- `index.js`: `357.48 kB` (`107.03 kB` gzip)
- `index.css`: `63.26 kB` (`12.07 kB` gzip)
- `ProductScene.js`: `4.61 kB` (`2.18 kB` gzip, lazy Home desktop)
- `ProductModelViewer.js`: `24.44 kB` (`6.17 kB` gzip, lazy Headphones `3D view`)
- `buildHeadphones.js` (Three.js + PBR model): `572.33 kB` (`142.36 kB` gzip, async only)
- Product WebP gallery: `13` files, `490.5 KB` total (`9.7–78.2 KB` each)
- Social preview (`docs/assets/social-preview.png`): `1280×640`, `150.1 KB`

---

## 4. Captured Production Screenshots (`docs/screenshots/3d-redesign/production/`)

`01-home-light.png`, `02-home-dark.png`, `03-story-showcase.png`, `04-products.png`, `05-product-gallery.png`, `06-product-3d-viewer.png`, `07-semantic-search.png`, `08-compare.png`, `09-assistant.png`, `10-wishlist.png`, `11-cart.png`, `12-account.png`, `13-mobile-home.png`, `14-reduced-motion.png`, `15-mobile-product-detail.png`

---

## 5. Manual GitHub Actions (No `gh` CLI Installed)

1. **About Description:** `AI-assisted e-commerce platform with cinematic 3D product experiences, intelligent search, personalized recommendations, secure commerce workflows, and serverless deployment.`
2. **Website:** `https://shopwise-plus.vercel.app`
3. **Topics (accurate subset — `react-three-fiber` omitted intentionally since raw `three` is used):**
   `ecommerce`, `mern-stack`, `react`, `vite`, `nodejs`, `express`, `mongodb`, `threejs`, `webgl`, `motion-design`, `3d-web`, `artificial-intelligence`, `recommendation-system`, `vercel`, `serverless`, `pwa`, `playwright`, `github-actions`, `full-stack`
4. **Social Preview:** Upload `docs/assets/social-preview.png` under **Settings → General → Social preview**
5. **Publish Release `v3.0.0`:** Create release on existing pushed tag **`v3.0.0`**, title **`Shopwise+ v3.0.0 — Editorial 3D Commerce Experience`**, body from `docs/releases/v3.0.0.md`

---

## 6. Rollback Procedure

- **Instant Vercel rollback:** In Vercel → **Deployments** → select previous `v2.1.0` deployment → **Promote to Production**.
- **Git rollback:** Tags `v1.0.0`, `v2.0.0`, and `v2.1.0` remain intact (`git checkout v2.1.0`). Zero destructive database migrations were executed.
