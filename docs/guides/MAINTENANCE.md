# Shopwise+ v2.0.0 — Maintenance & Operations Guide

## Recommended Maintenance Schedule
- **Weekly (2 min):** Visit https://shopwise-plus.avanidpoojary.tech/api/health and verify `{"ok":true,"runtime":"vercel-serverless","database":"connected"}`. Check Vercel **Runtime Logs** for errors. *(Render standby: https://shopwise-q9d2.onrender.com/api/health)*
- **Monthly (10 min):** Run `npm audit --omit=dev` (root, `client`, `server`) + `npm audit --audit-level=high`, check Atlas M0 storage usage (512 MB cap), and confirm Dependabot/GitHub security alerts are clear.
- **Quarterly / On Demand:** Rotate `JWT_SECRET` (invalidates active sessions cleanly) and `shopwise_app` Atlas password (update both Atlas Database Access and Render Environment in sync).

## MongoDB Atlas Backup & Recovery (M0 Free Limitation)
Atlas M0 Free does **not** include automated cloud snapshots. Before major schema or data changes:
```powershell
$env:MONGO_URI = Read-Host "Atlas shopwise-prod URI"
mongodump --uri="$env:MONGO_URI" --out="./backups/shopwise-$(Get-Date -Format yyyyMMdd)"
Remove-Item Env:MONGO_URI
```
Store backups securely **outside Git** (never commit dumps containing user emails or hashes).

## Credential Rotation Checklist
1. **Atlas DB User (`shopwise_app`):** Atlas → Database Access → Edit → Edit Password (20+ alphanumeric chars to avoid URI encoding issues) → Update User → wait 20s → update Render `MONGO_URI` → Save, rebuild, and deploy → verify `MongoDB connected` in Render Logs.
2. **JWT Secret:** Render → Environment → `JWT_SECRET` (generate 32+ random bytes) → Save. Existing JWTs automatically expire safely.
3. **Never paste passwords, API keys, or `MONGO_URI` into chat, screenshots, issues, or Git.**

## Render Free-Tier Monitoring & Limitations
- Sleeps after **15 minutes** of inactivity; first request takes **~30–60s** to cold-start.
- Ephemeral filesystem: `IMAGE_STORAGE_MODE=local` is automatically forced to `disabled` when `NODE_ENV=production`.
- Single-instance memory cap: `512 MB` (`WEB_CONCURRENCY=1`).
- In-memory rate limiting resets on container restarts (add Redis only if scaling beyond 1 instance).

## Demo Inventory & Data Hygiene
- `npm --prefix server run seed:products` reports what is missing; add `-- --apply` to write. Safe to repeat (idempotent & non-destructive; never overwrites existing prices, stock, or reviews).
- If demo stock is drained by simulated COD orders, cancel stale QA orders in `/admin/orders` to restore stock atomically once (never edit order status directly in MongoDB without matching stock).

## GitHub Actions Troubleshooting
- **Shared DB collision:** Every test file under `server/tests/` must append its own unique DB name to `process.env.TEST_MONGO_URI`.
- **Chromium missing libs:** Keep `npx playwright-core install --with-deps chromium` in `.github/workflows/ci.yml`.
- **E2E Checkout button mismatch:** CI builds with `VITE_ENABLE_PAYMENTS=true` strictly for the isolated mock-payment E2E run, then rebuilds with `VITE_ENABLE_PAYMENTS=false` before the production-default smoke test.
- **Test-order pollution:** Use fresh registered users inside concurrency/limit tests (see `api.test.js` COD cap test).

## Production Rollback
1. Open https://dashboard.render.com → **`shopwise`** → **Deploys**.
2. Click **Rollback** on the last verified `v1.0.0` deploy (`a0c5e29`) or prior healthy `v2.0.0` deploy.
3. Because all v2.0 MongoDB schema changes are **additive**, `v1.0.0` code reads v2.0 documents safely with zero destructive DB rollback.

## Enabling Optional External Integrations (Opt-In Only)
| Provider | Required Env Vars | Cost Note |
|---|---|---|
| Razorpay Test Mode | `PAYMENT_MODE=test`, `VITE_ENABLE_PAYMENTS=true`, `ALLOW_LIVE_PAYMENTS=false`, `RAZORPAY_KEY_ID` (`rzp_test_*`), `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Free sandbox |
| Google OAuth | `GOOGLE_CLIENT_ID` (add origin `https://shopwise-plus.avanidpoojary.tech` in Google Cloud Console) | Free |
| Resend Email | `EMAIL_MODE=live`, `EMAIL_PROVIDER=resend`, `EMAIL_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME` | Free tier limits |
| Cloudinary Images | `IMAGE_STORAGE_MODE=cloudinary`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Free tier limits |
| OpenAI Live | `OPENAI_API_KEY`, `OPENAI_MODEL` | Paid per token — monitor spend caps |

## Safe Project Shutdown (Zero Lingering Cost)
1. Render Dashboard → **`shopwise`** → **Settings** → **Suspend Service** (or Delete Web Service).
2. MongoDB Atlas → **Clusters** → `ShopwiseCluster` → **Pause** (or Terminate after exporting backup).
3. GitHub repo remains intact as a portfolio showcase (free).
