# Shopwise+ — Version 1.0 Deployment & Launch Report

**Release Version:** `v1.0.0`  
**Date:** 2026-12-24  
**Live Website URL:** https://shopwise-q9d2.onrender.com  
**GitHub Repository:** https://github.com/Avani02d/e-commerce-website  
**Branch:** `main`  
**Hosting Cost:** **$0/month** (Render Free Web Service + MongoDB Atlas M0 Free + GitHub Actions free tier)

---

## 1. Deployment Architecture

- **Frontend + API:** Single-service native Node.js deployment on Render (`render.yaml`, `NODE_ENV=production`, Express 5 serving `client/dist` alongside `/api/*` with React Router SPA fallback).
- **Database:** Separate MongoDB Atlas **M0 Free** cluster (`ShopwiseCluster`, AWS `ap-south-1` Mumbai), dedicated database **`shopwise-prod`**, least-privilege user **`shopwise_app`** (`readWrite` on `shopwise-prod` only). Earlier auto-created Atlas Admin user was deleted and rotated.
- **Payments:** Safely disabled (`PAYMENT_MODE=disabled`, `VITE_ENABLE_PAYMENTS=false`, `ALLOW_LIVE_PAYMENTS=false`). Live `rzp_live_*` keys are blocked unless `ALLOW_LIVE_PAYMENTS="true"`.
- **AI Assistant:** Catalog-aware demo fallback active (`OPENAI_API_KEY` unset; zero paid API calls).
- **Seeded Catalog:** Idempotent seed executed directly against `shopwise-prod` (`Cloud Knit Sneakers`, `Everyday Canvas Tote`, `Minimal Desk Lamp` — local user accounts and orders were **not** migrated).

---

## 2. Live Production Verification

### API & Security Smoke Test (`https://shopwise-q9d2.onrender.com`)
- `GET /api/health` → **200** (`392ms`, `database: "connected"`)
- `GET /` & `GET /products` (SPA fallback) → **200** (`id="root"` present)
- `GET /robots.txt` → **200**
- `GET /api/products` → **3 real MongoDB Atlas products**
- `POST /api/ai` → **200** (`mode: "demo"`, returns real Atlas catalog product)
- `POST /api/payments/webhook` → **503** (`Online payments are currently disabled`)
- `POST /api/payments/create-order` (unauth) → **401**
- `GET /api/orders/admin` (unauth) → **401**
- **Security Headers:** `Strict-Transport-Security: max-age=31536000; includeSubDomains`, tight Razorpay-ready `Content-Security-Policy` (`object-src 'none'`, `upgrade-insecure-requests`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`.

### Live Production Lighthouse (Warm Render Instance)
| Category | Score |
|---|---:|
| **Performance** | **97** |
| **Accessibility** | **100** |
| **Best Practices** | **100** |
| **SEO** | **100** |
| **Binary Failures** | **0** |

### Live Playwright QA & Responsive Audit (`docs/screenshots/production/`)
- **13 / 13 passed**, **0 console errors**, **0 page errors**, **0 failed requests**.
- **0px horizontal overflow** across `375×812` (mobile), `768×1024` (tablet), `1366×768` (laptop), and `1920×1080` (desktop).
- Captured screenshots: `01-home-light.png`, `02-home-dark.png`, `03-products.png`, `04-product-details.png`, `05-wishlist.png`, `06-cart.png`, `07-ai-assistant.png`, `08-mobile-home.png`.

### Automated Regression Suites & Audits
- **GitHub Actions CI (commit `6ce864e`):** **PASS** (confirmed green).
- `npm run check`: **PASS** (`vite v8.4.5`, 10 server modules).
- `npm test`: **8 / 8 PASS** (`3` DB outage HTTP `503` + `5` client regression checks).
- `npm run test:server`: **23 / 23 PASS** (auth, RBAC, CRUD, cart, order-first pricing, HMAC/webhook/replay protection, reservation expiry, COD exemption, concurrent double-cancel single restock, concurrent last-unit overselling, per-user open COD cap, order rate limiter).
- Local `npm run test:e2e`: **18 / 18 PASS** (`0` console/page/network errors).
- `npm audit --omit=dev` (root, client, server): **0 vulnerabilities**.

---

## 3. Task Status Classification

| Task | Status | Notes |
|---|---|---|
| GitHub Actions CI (`6ce864e`) | **Completed and verified** | Confirmed green by user |
| MongoDB Atlas M0 (`ShopwiseCluster` / `shopwise-prod`) | **Completed and verified** | Least-privilege `shopwise_app`, old admin user deleted |
| Render Blueprint live deployment | **Completed and verified** | Live at `https://shopwise-q9d2.onrender.com` |
| Production database seeding (idempotent) | **Completed and verified** | 3 catalog products verified via live API |
| Public demo inventory safeguards | **Completed and verified** | Open COD cap (`5`), qty cap (`10`), order rate limiter (`20/15m`) |
| Live production smoke, Playwright QA & Lighthouse | **Completed and verified** | `97/100/100/100`, 0 errors, 13/13 checks |
| Production screenshots (`docs/screenshots/production/`) | **Completed and verified** | 8 real live HTTPS screenshots saved |
| Documentation & portfolio launch updates | **Completed and verified** | `README.md`, `PORTFOLIO.md`, `PROJECT_STATUS.md`, `FINAL_DEPLOYMENT_REPORT.md` |
| GitHub tag `v1.0.0` | **Completed and verified** | Created & pushed after live deployment verification |
| Docker Desktop local container check | **Blocked** | Daemon stopped; non-blocking for Render native Node.js deploy |
| GitHub repo description/topics/homepage/Release UI | **Pending authentication** | No `gh` CLI or Chrome remote debugging; update in GitHub web UI |
| Real Razorpay test-mode & OpenAI live keys | **Pending credentials** | Intentionally disabled on public `$0/mo` demo |

---

## 4. Known Limitations, Backup & Rollback

- **Free-tier cold starts:** Render Free sleeps after inactivity (~30–50s first wake). Atlas M0 Free has a `512 MB` storage cap and shared cluster limits.
- **Demo payment disclaimer:** Payments are disabled (`PAYMENT_MODE=disabled`). `refund_pending` orders require manual reconciliation; automatic refunds are not implemented.
- **Backup & rollback:** Use Render's deploy history to roll back immediately to a prior healthy build. Atlas M0 has no automatic point-in-time backups; re-seed the catalog anytime via `npm --prefix server run seed:products`.
- **Maintenance:** Keep dependencies patched via `npm audit` and GitHub Actions CI. Update `CLIENT_URL` in Render if adding a custom domain.
