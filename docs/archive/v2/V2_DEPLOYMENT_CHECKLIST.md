# Shopwise+ v2.0 Deployment Checklist

## Safe Default Production Environment Variables (Render Free)

| Variable | Recommended Initial Value | Notes |
|---|---|---|
| `NODE_ENV` | `production` | Blocks `mock` payments & `local` image uploads |
| `MONGO_URI` | Atlas `shopwise-prod` URI | Secret env var in Render only |
| `JWT_SECRET` | Auto-generated ≥32 chars | Secret env var |
| `CLIENT_URL` | `https://shopwise-q9d2.onrender.com` | Exact origin |
| `PAYMENT_MODE` | `disabled` | Safe default (`test` only with `rzp_test_*`) |
| `VITE_ENABLE_PAYMENTS` | `false` | Build-time frontend flag |
| `ALLOW_LIVE_PAYMENTS` | `false` | Blocks `rzp_live_*` |
| `EMAIL_MODE` | `disabled` | Switch to `live` only after Resend key & sender verified |
| `IMAGE_STORAGE_MODE` | `disabled` | Switch to `cloudinary` only after credentials verified |
| `GOOGLE_CLIENT_ID` | *(unset until configured)* | Enables Google Sign-In when set |
| `OPENAI_API_KEY` | *(unset until approved)* | Keeps catalog-aware free demo fallback active |

## Hosting Cost Summary (Zero Paid Resources Required)
- **Render Web Service (Free):** \$0/month (sleeps after 15 min idle; cold start ~15–20s).
- **MongoDB Atlas (M0 Free):** \$0/month (512 MB storage, no automated backups).
- **GitHub Actions CI (public/free tier minutes):** \$0/month.
- **Optional free tiers (only if enabled later):** Resend (free tier), Cloudinary (free tier), Razorpay Test Mode (\$0, fake money).

## Pre-Release Verification Gate
- [x] `npm run check` passes (`0`)
- [x] `npm test` passes (**8 / 8**)
- [x] `npm run test:server` passes (**48 / 48**)
- [x] All 5 isolated E2E suites pass (**65 / 65**)
- [x] Fresh local v2.0 Lighthouse audits recorded (Home Mobile `99/100/100/100`, Home Desktop `100/100/100/100`)
- [x] `npm audit --omit=dev` = **0 vulnerabilities** (root, client, server)
- [x] Secret scan clean (**0 leaked secrets**)
- [x] `render.yaml` updated with safe defaults
- [x] Push `feature/shopwise-v2` & confirm GitHub Actions CI passes (`70ce82d` — both `push` and `pull_request` green)
- [x] Merge PR #1 to `main` (`daaaaae`) & deploy `v2.0.0` live on Render Free
- [x] Verify Atlas `shopwise-prod` enriched catalog (6 products), live QA (`16/16`), live Lighthouse (`92–99 / 100 / 100 / 100`), & live screenshots
