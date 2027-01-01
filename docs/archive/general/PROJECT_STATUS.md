# Shopwise+ Project Status

> Archived on 1 January 2027. The current state is in the [README](../../../README.md).

**Latest Released & Live Production Version:** **`v4.1.0`** (deployed on `main`, https://shopwise-plus.avanidpoojary.tech)  
**Hosting & Database:** Vercel Hobby (`bom1` Mumbai) + MongoDB Atlas M0 (`shopwise-prod`, `$0/month`)  
**Preserved Tags:** `v1.0.0`, `v2.0.0`, `v2.1.0`, `v3.0.0`, `v3.1.0`, `v4.0.0`

Checks and open points: [readiness report](../../reports/V4.1_RELEASE_READINESS.md).

---

## Live Production (`v4.1.0`)

| Page | Performance, phone | Performance, desktop | Largest paint, phone | Largest paint, desktop | Layout shift |
|---|---|---|---|---|---|
| Home | 98 | 100 | 2.05 s | 0.47 s | 0 |
| Catalog | 99 | 100 | 1.86 s | 0.45 s | 0 |
| Headphones | 99 | 100 | 1.84 s | 0.45 s | 0 |

Measured on the live site on 1 January 2027, median of three runs, one at a time. Accessibility, best practices and SEO are 100 on every page. Blocking time is at most 122 ms on phones and 0 ms on desktop. Details: [release notes](../../releases/v4.1.0.md).

## Earlier production (`v4.0.0`)

| Page | Performance, phone | Performance, desktop | Largest paint, phone | Largest paint, desktop | Layout shift |
|---|---|---|---|---|---|
| Home | 99 | 100 | 1.96 s | 0.41 s | 0 |
| Catalog | 99 | 100 | 1.98 s | 0.43 s | 0 |
| Headphones | 100 | 100 | 1.81 s | 0.43 s | 0 |

Measured on the live site on 27 December 2026, median of three runs. Accessibility, best practices and SEO are 100 on every page. Blocking time is at most 24 ms on phones and 0 on desktop. Details: [release notes](../../releases/v4.0.0.md).

## Earlier production (`v3.0.0`)

- **Editorial 3D Storefront:** Single `Manrope` typeface, restrained warm-ivory / terracotta and deep-charcoal / copper palettes, 13 bundled AI-generated WebP product images (`490.5 KB`), original procedural Three.js `StudioWirelessHeadphones` hero, scroll-driven `StoryShowcase`, interactive 360° viewer (`Images | 3D view`), and `MotionContext` reduced-motion toggle.
- **Serverless Backend:** Express 5 (`api/index.js`), cached Mongoose pooling, atomic TTL distributed rate limiting (`RateLimitCounter`), `CRON_SECRET` daily sweep, Helmet `9.0.0` CSP, and `sw.js` (`shopwise-static-v3`).
- **Live Vercel `bom1` Lighthouse (Pre-Final A11y Patch):**
  - Homepage Desktop: **`100`** (`0.7 s` LCP, `0 ms` TBT, `0.006` CLS, `30 ms` TTFB)
  - Homepage Mobile: **`97`** (`2.2 s` LCP, `20 ms` TBT, `0.044` CLS, `30 ms` TTFB)
  - Product Catalog Mobile: **`94`** (`2.6 s` LCP, `60 ms` TBT, `0.092` CLS, `50 ms` TTFB)
  - Product Details (Mug) Mobile: **`96`** (`2.6 s` LCP, `30 ms` TBT, `0` CLS)
  - Product Details (3D Headphones) Mobile: **`96`** (`2.6 s` LCP, `0 ms` TBT, `0.01` CLS)
- **Automated & Browser QA:** `128 / 128` local checks (`npm run check`, `8/8` client/outage, `55/55` server, `65/65` isolated Playwright E2E) + live non-destructive QA (`0` console/page/unexpected failed, `0px` overflow across `320–1920px`).
- **Security:** `0` high/critical production vulnerabilities across root, `client`, and `server`; `0` leaked secrets.

## Disabled / Optional External Integrations

| Integration | Status |
|---|---|
| Razorpay (`PAYMENT_MODE=disabled`) | Intentionally disabled in public demo; mock & `razorpay_test` verified locally |
| Resend Email (`EMAIL_MODE=disabled`) | Disabled; preview outbox verified locally |
| Cloudinary (`IMAGE_STORAGE_MODE=disabled`) | Disabled; local upload validation verified locally |
| Google OAuth (`GOOGLE_CLIENT_ID` unset) | Graceful fallback; RS256 JWKS tested with mocked tokens |
| OpenAI (`OPENAI_API_KEY` unset) | Catalog-aware deterministic demo fallback active |
| Render Standby (`render.yaml`) | Legacy rollback blueprint preserved |
