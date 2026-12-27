# Shopwise+ — Vercel Deployment Guide

This guide covers deploying **Shopwise+** as a **single Vercel Hobby project** (React 19 + Vite 8 static SPA on the Edge CDN, Express 5 API on Vercel Node.js Functions in `bom1`, and existing MongoDB Atlas M0 `shopwise-prod`).

> **Cost:** `$0/month` (Vercel Hobby + MongoDB Atlas M0 Free). Keep `PAYMENT_MODE=disabled`, `VITE_ENABLE_PAYMENTS=false`, `ALLOW_LIVE_PAYMENTS=false`, `EMAIL_MODE=disabled`, and `IMAGE_STORAGE_MODE=disabled` for safe public demo hosting.

---

## 1. Prerequisites

- GitHub account with access to `https://github.com/Avani02d/e-commerce-website`
- Free **Vercel Hobby** account (sign up via GitHub at https://vercel.com)
- Existing **MongoDB Atlas M0** cluster (`ShopwiseCluster`, DB `shopwise-prod`, user `shopwise_app`)
- A **separate** MongoDB database (or Atlas dev cluster / blank `MONGO_URI`) for Preview deployments — **never connect untrusted previews to `shopwise-prod`**

---

## 2. Import the Repository on Vercel

1. Go to https://vercel.com/new and select **Import Git Repository** → `Avani02d/e-commerce-website`.
2. Set **Project Name** to `shopwise-plus` (or an available slug).
3. Keep **Root Directory** as `./` (repository root).
4. Vercel automatically detects `vercel.json`:
   - **Install Command:** `npm ci --prefix client && npm ci --omit=dev --prefix server`
   - **Build Command:** `npm run build --prefix client`
   - **Output Directory:** `client/dist`
   - **Function Region:** `bom1` (Mumbai, India)
   - **Cron Job:** `0 3 * * *` → `GET /api/internal/maintenance/sweep` (daily UTC — Hobby limit)
5. **Do not click Deploy yet** until environment variables are configured below.

---

## 3. Configure Environment Variables

In **Project Settings → Environment Variables**, configure **Production** variables first (never expose backend secrets with `VITE_*`):

| Variable | Scope | Value | Notes |
|---|---|---|---|
| `NODE_ENV` | Production | `production` | Enforces security checks & disables `mock` payments |
| `MONGO_URI` | Production | Atlas `shopwise-prod` URI | URL-encode special password characters; never commit |
| `JWT_SECRET` | Production | 32+ char random secret | Preserve existing Render secret if keeping active sessions, or rotate |
| `CLIENT_URL` | Production | `https://shopwise-plus.avanidpoojary.tech` | The site's exact address, without a trailing slash. Use your own for a fork |
| `CRON_SECRET` | Production | 32+ char random secret | Protects `/api/internal/maintenance/sweep` (Vercel Cron sends Bearer token automatically) |
| `PAYMENT_MODE` | Production | `disabled` | Returns HTTP `503` on online payment endpoints |
| `VITE_ENABLE_PAYMENTS` | Production | `false` | Build-time flag keeping online checkout disabled |
| `ALLOW_LIVE_PAYMENTS` | Production | `false` | Blocks `rzp_live_*` keys |
| `EMAIL_MODE` | Production | `disabled` | Keeps live Resend email disabled |
| `IMAGE_STORAGE_MODE` | Production | `disabled` | Keeps admin uploads disabled (ephemeral filesystem) |
| `ORDER_RESERVATION_MINUTES` | Production | `30` | Online unpaid reservation expiry window |

Generate strong secrets locally without echoing to shared logs:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

For **Preview** scope, set the same non-secret flags (`PAYMENT_MODE=disabled`, `VITE_ENABLE_PAYMENTS=false`, `EMAIL_MODE=disabled`, `IMAGE_STORAGE_MODE=disabled`, `NODE_ENV=production`) plus a **separate staging `MONGO_URI`** (or leave `MONGO_URI` unset so DB-backed routes safely return `503`).

---

## 4. MongoDB Atlas Network Access (Explicit Security Decision)

Vercel Hobby Functions do **not** have static outbound IP addresses.

- **Free-tier option:** In MongoDB Atlas → **Network Access**, explicitly allow `0.0.0.0/0` *only after confirming*:
  - `shopwise_app` has a freshly rotated, high-entropy password (not shared in chat/logs).
  - User privileges are strictly scoped to `readWrite` on `shopwise-prod` (no admin/cluster-wide roles).
  - TLS remains enforced (default on `mongodb+srv://`).
- **Stricter paid option (out of scope for `$0/month`):** Upgrade to Vercel Pro + Static IPs or Atlas Private Endpoint.

---

## 5. Deploy & Verify Preview First

1. Push `feature/vercel-migration` to GitHub — Vercel builds a **Preview Deployment** automatically.
2. Verify on the Preview URL:
   - `GET /api/health` returns `HTTP 200` JSON with `"runtime":"vercel-serverless"`.
   - `GET /api/does-not-exist` returns `HTTP 404` JSON (never HTML).
   - `GET /api/internal/maintenance/sweep` returns `401` without Bearer token (`503` if `CRON_SECRET` unset).
   - Direct navigation/refresh on `/products` and `/compare` loads the SPA cleanly.
   - `/manifest.webmanifest`, `/sw.js`, and `/offline.html` return `HTTP 200` with proper cache headers.
   - Zero errors in Vercel **Runtime Logs**.

---

## 6. Promote to Production & Update `CLIENT_URL`

1. Open a PR from `feature/vercel-migration` into `main`, verify GitHub Actions CI passes, and merge.
2. Vercel deploys `main` to Production.
3. Confirm the exact production domain (e.g., `https://shopwise-plus.avanidpoojary.tech`).
4. Update `CLIENT_URL` in Vercel **Production** env vars if the assigned domain differs, then redeploy once.
5. Run non-destructive production QA, Lighthouse audits, and capture screenshots under `docs/screenshots/vercel/production/`.
6. **PWA Notice:** Existing PWA users who installed Shopwise+ from `https://shopwise-q9d2.onrender.com` must uninstall that shortcut and reinstall from the new Vercel origin.

---

## 7. Optional CLI Deployment

```powershell
npx vercel login
npx vercel link
npx vercel --prod
```

Do **not** commit `.vercel/` directory or any `.env` files.
