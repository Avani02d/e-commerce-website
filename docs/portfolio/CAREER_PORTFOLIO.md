# Shopwise+ v2.1.0 — Career Portfolio & Resume Kit

**Live Website:** https://shopwise-plus.vercel.app *(Vercel Hobby `bom1` + MongoDB Atlas M0; Render preserved as standby rollback)*  
**GitHub Repository:** https://github.com/Avani02d/e-commerce-website  
**Release:** `v2.1.0` · **License:** MIT

---

## Professional Project Title
**Shopwise+ — AI-Assisted Serverless Full-Stack E-Commerce Platform & Installable PWA**

## Short Resume Description
Security-hardened serverless full-stack e-commerce platform and PWA (React 19, Vite 8, Express 5 on Vercel `bom1`, MongoDB Atlas) featuring hybrid natural-language search, content-based recommendations, atomic MongoDB-backed distributed rate limiting, server-authoritative order-first payments, concurrency guards, admin analytics, PDF order summaries, and automated CI/CD.

## Four Strong Resume Bullet Points
- Architected and migrated an installable **serverless PWA e-commerce platform** (React 19, Vite 8, Express 5 on Vercel `bom1`, MongoDB Atlas) with Edge CDN delivery (`30 ms` TTFB), route-based code splitting (−14.9% initial JS payload), strict service-worker private-API cache exclusions, and **100 Desktop / 99 Mobile Home / 99 Mobile Catalog / 93 Mobile Detail** live Lighthouse Performance (**100 Accessibility, Best Practices, and SEO**).
- Engineered a **server-authoritative, order-first commerce engine** with integer-paise pricing, atomic stock reservation, concurrent-safe coupon redemption, 30-minute expiry strictly for unpaid online orders (incl. `razorpay_test`; COD exempt), timing-safe HMAC signature checks, raw-body webhooks, and explicit `PAYMENT_MODE=disabled|mock|test|live` guards.
- Implemented **serverless reliability & distributed security**: global cached MongoDB connection pooling with failure recovery, atomic TTL-backed MongoDB rate limiting across concurrent invocations (verified live across 5 parallel requests), `CRON_SECRET`-protected daily maintenance sweeps with throttled request-triggered reconciliation, HS256 JWT with DB-backed RBAC and password-reset invalidation, and RS256 Google OIDC JWKS verification.
- Built **AI-assisted discovery, operations & QA automation**: hybrid natural-language search (`hybrid-local`), personalized recommendations, 2–4 item comparison, prompt-injection-guarded assistant, aggregation-based admin analytics, formula-safe CSV export, in-memory `pdfkit` summaries, and **145/145 verified checks** (`63` automated, `65` isolated Playwright E2E in CI, `17` live Vercel QA) with **0 dependency vulnerabilities**.

## Detailed Project Description
Shopwise+ `v2.1.0` is a production-deployed portfolio application demonstrating end-to-end full-stack and serverless engineering beyond basic CRUD. It runs on **Vercel Hobby (`bom1` Mumbai) + MongoDB Atlas M0 (`$0/month`)**, intentionally keeps unverified paid integrations safely disabled (`PAYMENT_MODE=disabled`, `EMAIL_MODE=disabled`, `IMAGE_STORAGE_MODE=disabled`, Google OAuth unset, OpenAI demo fallback active), and verifies every core flow via reproducible `node:test`, isolated Playwright E2E suites, live Lighthouse audits, and GitHub Actions CI.

## Technology Stack
- **Frontend:** React 19, Vite 8, React Router 7, CSS Custom Properties, PWA (`manifest.webmanifest`, `sw.js`)
- **Backend:** Node.js 22+, Express 5 (Vercel serverless handler + local Node), Mongoose 9, `pdfkit`, Helmet, CORS, `express-rate-limit`, `bcryptjs`, `jsonwebtoken`, `openai`, `razorpay`
- **Database:** MongoDB Atlas M0 (11 collections incl. TTL `RateLimitCounter`, atomic updates, unique sparse indexes, aggregation pipelines)
- **Testing & DevOps:** `node:test`, `playwright-core`, `lighthouse`, GitHub Actions (`ubuntu-latest` + MongoDB 8), Vercel Hobby (`bom1`), Render (standby rollback), Docker (Dockerfile/Compose configured; local daemon stopped)

## LinkedIn Launch Announcement (Draft — Do Not Auto-Publish)

> Excited to ship **Shopwise+ `v2.1.0`** — migrated to a **serverless Vercel (`bom1`) + MongoDB Atlas** architecture (`$0/month`)!
>
> • **Global CDN + Express 5 serverless:** Vite SPA at **`30 ms` TTFB**, Express API co-located in Mumbai (`152–263 ms` TTFB vs. `16.6 s` Render Free cold wakeup).
> • **Serverless engineering:** Cached Mongoose connection pooling with recovery, atomic TTL-backed **MongoDB shared rate limiting**, and `CRON_SECRET`-protected daily sweeps + throttled reservation reconciliation.
> • **Safe commerce & AI discovery:** Hybrid natural-language search, content-based recommendations, 2–4 item comparison, order-first integer-paise pricing, atomic stock & coupon concurrency guards, admin analytics, and in-memory `pdfkit` summaries.
> • **Verified quality:** **145/145 checks** (63 automated + 65 isolated Playwright E2E + 17 live Vercel QA), **0 dependency vulnerabilities**, and live Lighthouse scores of **100 Desktop / 99 Mobile Home / 99 Mobile Catalog / 93 Mobile Detail** (**100 A11y / 100 BP / 100 SEO**).
>
> Live Demo: https://shopwise-plus.vercel.app  
> GitHub: https://github.com/Avani02d/e-commerce-website  
> *(Demo note: online payments are intentionally disabled for safe public demonstration.)*
>
> #FullStack #React #NodeJS #Express #MongoDB #Vercel #Serverless #WebSecurity #PWA #Playwright #DevOps

## LinkedIn Projects Section Description
Full-stack AI-assisted e-commerce platform and installable PWA running on **Vercel Hobby (`bom1`) + MongoDB Atlas M0** (`$0/month`). Features hybrid natural-language search, recommendations, product comparison, reviews, integer-paise coupons, server-authoritative order-first payments, atomic concurrency guards, shared MongoDB rate limiting, `CRON_SECRET`-protected maintenance sweeps, admin analytics, PDF summaries, GitHub Actions CI, and **145/145 verified checks**. Live Lighthouse: **100 Desktop / 99 Mobile Home / 99 Mobile Catalog / 93 Mobile Detail** (100 A11y/BP/SEO).

## LinkedIn Featured Section Description
**Shopwise+ `v2.1.0` — Live Serverless E-Commerce Platform & PWA**  
Try natural-language search (`headphones for studying under 2000`), compare items side-by-side, chat with the catalog-grounded AI assistant, and inspect responsive dark/light modes at `30 ms` edge TTFB.

## GitHub Profile Project Description
AI-assisted full-stack e-commerce platform & installable PWA on Vercel serverless (`bom1`) + MongoDB Atlas featuring hybrid search, recommendations, shared MongoDB rate limiting, secure order-first payments, admin analytics, PDF generation, and **145/145 verified checks**.

## Key Technical Skills Demonstrated
Full-stack & serverless architecture · React performance & code splitting · REST API design · Express 5 hardening · MongoDB connection pooling, schema design, TTL/unique indexes & aggregations · Distributed rate limiting · Concurrency control · Payment/webhook cryptography · OAuth 2.0 / OIDC JWT verification · PWA & Service Worker security · PDF/CSV generation · Automated integration & Playwright E2E testing · CI/CD & cloud deployment.
