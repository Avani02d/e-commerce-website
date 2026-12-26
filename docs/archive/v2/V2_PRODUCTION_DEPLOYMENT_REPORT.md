# Shopwise+ v2.0.0 — Production Deployment Report

**Official Release:** `v2.0.0`  
**Live Website:** https://shopwise-q9d2.onrender.com  
**GitHub Repository:** https://github.com/Avani02d/e-commerce-website  
**Merged Release Commit:** `daaaaae` (PR #1: `feature/shopwise-v2` → `main`)  
**GitHub Actions CI:** **GREEN ✓** (`CI / push` and `CI / pull_request` passed on `70ce82d`)  
**Hosting:** Render Free Web Service (`$0/month`) + MongoDB Atlas M0 Free (`ShopwiseCluster` / `shopwise-prod`, `$0/month`)

---

## Live Production Verification (`https://shopwise-q9d2.onrender.com`)

### Health & Security Headers
- `GET /api/health`: **`HTTP 200 OK`** (`{"ok":true,"service":"ecommerce-api","uptime":147,"database":"connected"}`)
- `Strict-Transport-Security`: `max-age=31536000; includeSubDomains`
- `Content-Security-Policy`: strict allowlist for `'self'`, `razorpay.com`, `accounts.google.com`, `fonts.googleapis.com` / `fonts.gstatic.com`, `script-src-attr 'none'`, `object-src 'none'`
- `X-Content-Type-Options`: `nosniff` · `X-Frame-Options`: `SAMEORIGIN` · `Referrer-Policy`: `no-referrer`
- `RateLimit`: `"300-in-15min"` active on `/api`
- `GET /api/auth/providers`: `{"local":true,"googleEnabled":false,"googleClientId":null,"passwordResetEnabled":false}`
- `POST /api/payments/webhook`: **`503`** (safely disabled)
- `GET /manifest.webmanifest`, `/sw.js`, `/offline.html`, `/robots.txt`, `/products`, `/compare`: all **`200 OK`**
- `GET /api/products`: **6 enriched products live** on Atlas `shopwise-prod` (original 3 `_id`s preserved + 3 new v2.0 products inserted with `tags`, `features`, `specs`)
- `GET /api/products/search?q=sneakers+under+3000`: **`mode: "hybrid-local"`**, returned `Cloud Knit Sneakers` (`category: "Footwear"`, `maxPrice: 3000`)

### Live Production Playwright QA (Non-Destructive)
- **Result:** **`16 / 16 PASS`** (`0` console errors, `0` page errors, `0` failed requests, `0px` horizontal overflow at `375×812`, `768×1024`, `1366×768`, `1920×1080`)
- Confirmed active Service Worker with **5 static assets cached** and **zero private API/auth/admin/order URLs cached**
- Confirmed `offline.html` renders cleanly with **zero CSP violations**
- Confirmed live AI demo fallback returns grounded catalog matches (`mode=demo`)
- Confirmed Google OAuth gracefully disabled & `/admin/analytics` blocked for guests

### Fresh Live Production Lighthouse Audits (Warm Instance)

| Page | Preset | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | SI |
|---|---|---:|---:|---:|---:|---|---|---|---|---|
| **Home (`/`)** | Mobile | **94** | **100** | **100** | **100** | 2.4 s | 2.4 s | 0 ms | 0.005 | 3.4 s |
| **Home (`/`)** | Desktop | **99** | **100** | **100** | **100** | 0.8 s | 0.8 s | 0 ms | 0.001 | 0.8 s |
| **Products (`/products`)** | Mobile | **98** | **100** | **100** | **100** | 1.9 s | 1.9 s | 10 ms | **0.001** | 2.0 s |
| **Product Detail (`/products/:id`)** | Mobile | **92** | **100** | **100** | **100** | 1.9 s | 2.8 s | 0 ms | **0.098** | 2.0 s |

### Safe Production Environment Configuration (No Secrets)
- `NODE_ENV=production`
- `PAYMENT_MODE=disabled`, `VITE_ENABLE_PAYMENTS=false`, `ALLOW_LIVE_PAYMENTS=false`
- `EMAIL_MODE=disabled`
- `IMAGE_STORAGE_MODE=disabled`
- `CLIENT_URL=https://shopwise-q9d2.onrender.com`
- Optional provider keys left unset (`OPENAI_API_KEY`, `RAZORPAY_*`, `GOOGLE_CLIENT_ID`, `EMAIL_API_KEY`, `CLOUDINARY_*`)

### Real Production Screenshots (`docs/screenshots/v2/production/`)
- `01-home-light.png`, `02-home-dark.png`, `03-products.png`, `04-semantic-search.png`, `05-compare.png`, `06-product-details-reviews.png`, `07-wishlist.png`, `08-cart.png`, `09-ai-assistant.png`, `10-login-oauth.png`, `11-mobile-home.png`.

### Status Summary
- **Completed & verified live:** Core storefront, dark/light themes, 6-product enriched Atlas catalog, hybrid natural-language search, recommendations, comparison, reviews UI, wishlist/cart, AI demo assistant, PWA + SW cache isolation, offline fallback, security headers, disabled payment guard, admin access block, responsive layouts, live Lighthouse (`92–99` Perf, `100` A11y/BP/SEO).
- **Verified locally & in CI (121/121):** Full authenticated CRUD, coupons concurrency, reviews moderation, analytics, CSV export, PDF summaries, email preview/outbox, password reset + JWT invalidation, image upload magic-byte + dimension validation, `PAYMENT_MODE=test` guards.
- **Pending external credentials (opt-in, intentionally disabled in prod):** Razorpay test mode (`rzp_test_*`), Google OAuth (`GOOGLE_CLIENT_ID`), Resend email (`EMAIL_MODE=live`), Cloudinary (`IMAGE_STORAGE_MODE=cloudinary`), OpenAI (`OPENAI_API_KEY`).
- **Blocked locally:** Docker Desktop daemon stopped (non-blocking for Render native Node.js deployment).
- **Operational Note:** Database user `shopwise_app` password was rotated cleanly during deployment (`MongoDB connected` verified on live Render).
