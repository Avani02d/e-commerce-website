# Shopwise+ v2.0.0 — Career Portfolio & Resume Kit

**Live Website:** https://shopwise-plus.vercel.app *(Vercel Hobby `bom1` + MongoDB Atlas M0; Render preserved as rollback)*  
**GitHub Repository:** https://github.com/Avani02d/e-commerce-website  
**Release:** `v2.0.0` · **License:** MIT

---

## Professional Project Title
**Shopwise+ — AI-Assisted Full-Stack E-Commerce Platform & Installable PWA**

## Short Resume Description
Security-hardened full-stack e-commerce platform and PWA (React 19, Vite 8, Express 5, MongoDB Atlas) featuring hybrid natural-language search, content-based recommendations, server-authoritative order-first payments, atomic inventory & coupon concurrency controls, admin analytics, PDF order summaries, and automated CI/CD.

## Four Strong Resume Bullet Points
- Architected and deployed an installable **PWA e-commerce platform** (React 19, Vite 8, Express 5, MongoDB Atlas) with route-based code splitting (−14.9% initial JS payload), strict service-worker private-API cache exclusions, and **94–99 live Lighthouse Performance** with **100 Accessibility, Best Practices, and SEO**.
- Engineered a **server-authoritative, order-first commerce engine** with integer-paise pricing, atomic stock reservation, concurrent-safe coupon redemption, 30-minute expiry strictly for unpaid online orders (COD exempt), timing-safe HMAC signature checks, raw-body webhooks, and explicit `PAYMENT_MODE=disabled|mock|test|live` guards.
- Implemented **AI-assisted discovery & operations**: hybrid natural-language search (`hybrid-local`), content-based personalized recommendations, 2–4 item comparison, multi-turn prompt-injection-guarded assistant, reviews with strict `Demo order` vs. `Verified purchase` badges, aggregation-based admin analytics (separating real vs. simulated value), formula-safe CSV export, and in-memory `pdfkit` PDF summaries.
- Built full **security & QA automation**: HS256 JWT with DB-backed RBAC and password-reset token invalidation, RS256 Google OIDC JWKS verification, atomic email outbox, magic-byte + pixel-dimension image validation, and **137/137 verified checks** (56 automated, 65 isolated Playwright E2E in GitHub Actions, 16 live HTTPS QA) with **0 dependency vulnerabilities**.

## Detailed Project Description
Shopwise+ `v2.0.0` is a production-deployed portfolio application demonstrating end-to-end full-stack engineering beyond basic CRUD. It runs on Render Free + MongoDB Atlas M0 (`$0/month`), intentionally keeps unverified paid integrations safely disabled (`PAYMENT_MODE=disabled`, `EMAIL_MODE=disabled`, `IMAGE_STORAGE_MODE=disabled`, Google OAuth unset, OpenAI demo fallback active), and verifies every core flow via reproducible `node:test`, isolated Playwright E2E suites, Lighthouse audits, and GitHub Actions CI.

## Technology Stack
- **Frontend:** React 19, Vite 8, React Router 7, CSS Custom Properties, PWA (`manifest.webmanifest`, `sw.js`)
- **Backend:** Node.js 22+, Express 5, Mongoose 9, `pdfkit`, Helmet, CORS, `express-rate-limit`, `bcryptjs`, `jsonwebtoken`, `openai`, `razorpay`
- **Database:** MongoDB Atlas M0 (10 collections, atomic updates, TTL & unique sparse indexes, aggregation pipelines)
- **Testing & DevOps:** `node:test`, `playwright-core`, `lighthouse`, GitHub Actions (`ubuntu-latest` + MongoDB 8), Render, Docker (Dockerfile/Compose configured; local daemon stopped)

## LinkedIn Launch Announcement (Draft — Do Not Auto-Publish)

> Excited to launch **Shopwise+ `v2.0.0`** — an AI-assisted, installable PWA e-commerce platform built with React 19, Vite 8, Express 5, and MongoDB Atlas!
>
> Instead of a basic storefront CRUD demo, I focused on production engineering, security, and measurable quality:
> • **Intelligent discovery:** Hybrid natural-language search (budget/category/typo-tolerant), content-based recommendations, 2–4 item comparison, and a multi-turn catalog-grounded AI assistant.
> • **Safe commerce & concurrency:** Order-first integer-paise pricing, atomic inventory & coupon reservation, 30-min expiry for unpaid online orders (COD exempt), timing-safe HMAC verification, raw-body webhooks, and `PAYMENT_MODE=disabled|mock|test|live` safety switches.
> • **Admin intelligence & docs:** MongoDB aggregation analytics strictly separating live revenue from simulated COD/mock/test-mode orders, formula-safe CSV exports, in-memory `pdfkit` summaries, durable email outbox, and SHA-256 single-use password reset.
> • **Installable PWA & verified quality:** Strict private-API service-worker exclusions, **137/137 verified checks** (56 automated + 65 isolated Playwright E2E in CI + 16 live HTTPS QA), **0 dependency vulnerabilities**, and warm live Lighthouse scores of **94–99 Performance / 100 Accessibility / 100 Best Practices / 100 SEO**.
>
> Live Demo: https://shopwise-plus.vercel.app  
> GitHub: https://github.com/Avani02d/e-commerce-website  
> *(Demo note: online payments are intentionally disabled; Render Free sleeps when idle.)*
>
> #FullStack #React #NodeJS #Express #MongoDB #WebSecurity #PWA #Playwright #DevOps #SoftwareEngineering

## LinkedIn Projects Section Description
Full-stack AI-assisted e-commerce platform and installable PWA (React 19, Vite 8, Express 5, MongoDB Atlas). Features hybrid natural-language search, content-based recommendations, product comparison, reviews, integer-paise coupons, server-authoritative order-first payments, atomic concurrency guards, admin analytics, PDF summaries, GitHub Actions CI, and 137/137 verified automated/E2E/live QA checks. Live Lighthouse: 94–99 Perf, 100 A11y/BP/SEO.

## LinkedIn Featured Section Description
**Shopwise+ `v2.0.0` — Live AI-Assisted E-Commerce Platform & PWA**  
Try natural-language search (`headphones for studying under 2000`), compare items side-by-side, chat with the catalog-grounded AI assistant, and inspect responsive dark/light modes. Built with zero paid APIs required and backed by full CI/CD.

## GitHub Profile Project Description
AI-assisted full-stack e-commerce platform & installable PWA featuring hybrid natural-language search, recommendations, secure order-first payments, coupon/stock concurrency protection, admin analytics, PDF generation, and 137/137 verified checks.

## Key Technical Skills Demonstrated
Full-stack architecture · React performance & code splitting · REST API design · Express 5 hardening · MongoDB schema design, indexes & aggregations · Concurrency control · Payment/webhook cryptography · OAuth 2.0 / OIDC JWT verification · PWA & Service Worker security · PDF/CSV generation · Automated integration & Playwright E2E testing · CI/CD & cloud deployment.
