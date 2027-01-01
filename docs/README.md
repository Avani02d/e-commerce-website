# Shopwise+ Documentation Hub

Welcome to the central documentation index for **Shopwise+**.

- **Latest Released & Live Production Version:** [`v4.1.0`](releases/v4.1.0.md) — [shopwise-plus.avanidpoojary.tech](https://shopwise-plus.avanidpoojary.tech) (Vercel Hobby `bom1` + MongoDB Atlas M0)
- **Root Quick Start:** [../README.md](../README.md)

---

## Architecture & API

| Document | Description |
|---|---|
| [ARCHITECTURE.md](architecture/ARCHITECTURE.md) | System, frontend, backend, MongoDB schema, AI, payment, security, and 20 Mermaid diagrams |
| [API_REFERENCE.md](api/API_REFERENCE.md) | Complete REST API endpoints, auth rules, payloads, and error codes |

## Developer & Operations Guides

| Document | Description |
|---|---|
| [SETUP.md](guides/SETUP.md) | Local development setup, MongoDB seeding, admin promotion, and environment variables |
| [RELEASE_V4.1.md](guides/RELEASE_V4.1.md) | Releasing the catalog and admin area: open points, steps and going back |
| [DEVICE_CHECKLIST_V4.1.md](testing/DEVICE_CHECKLIST_V4.1.md) | What to try on real phones and in Safari |
| [NODE_CRASH_WINDOWS.md](reports/NODE_CRASH_WINDOWS.md) | Why Node.js 24.15.0 sometimes stops on Windows |
| [DEPLOYMENT.md](guides/DEPLOYMENT.md) | Single-project Vercel Hobby (`bom1`) deployment guide and required secrets |
| [MAINTENANCE.md](guides/MAINTENANCE.md) | Health checks, dependency audits, backups, credential rotation, and Atlas monitoring |
| [CATALOG_MIGRATION.md](guides/CATALOG_MIGRATION.md) | Adding the v4.1.0 products to the live database, and going back |
| [ROLLBACK.md](guides/ROLLBACK.md) | Going back from v4.0.0, and the earlier Render to Vercel fallback |
| [e2e/README.md](../e2e/README.md) | Running isolated Playwright E2E regression suites and Lighthouse audits |

## Design & UI/UX

| Document | Description |
|---|---|
| [CREATIVE_DIRECTION.md](design/CREATIVE_DIRECTION.md) | "On the studio table" (v4.0.0), with the v3.0 direction kept for reference |
| [MOTION_DESIGN_SYSTEM.md](design/MOTION_DESIGN_SYSTEM.md) | Motion rules, inventory of every animation, scroll story and reduced motion |
| [3D_ASSET_GUIDE.md](design/3D_ASSET_GUIDE.md) | How the six models are built, lit, loaded, timed and released |
| [ASSET_LICENSES.md](design/ASSET_LICENSES.md) | Licensing & attribution for product images, procedural 3D, fonts, and libraries |
| [DESIGN_SYSTEM.md](design/DESIGN_SYSTEM.md) | Light/dark CSS custom property tokens, typography, motion, and breakpoints |
| [UI_UX_REDESIGN_PLAN.md](design/UI_UX_REDESIGN_PLAN.md) | Audit and planned UX improvements for the v3.0 storefront redesign *(v3.0 preview branch)* |
| [PRODUCT_IMAGES.md](design/PRODUCT_IMAGES.md) | AI-generated product image inventory and safe idempotent DB image script *(v3.0 preview branch)* |
| [FRONTEND_REDESIGN_REPORT.md](design/FRONTEND_REDESIGN_REPORT.md) | Summary of frontend redesign components, interactions, and accessibility fixes *(v3.0 preview branch)* |

## Security

| Document | Description |
|---|---|
| [SECURITY.md](../SECURITY.md) | Supported versions, responsible vulnerability reporting, and demo deployment limits |
| [V2_SECURITY_REPORT.md](security/V2_SECURITY_REPORT.md) | Security hardening review covering auth, commerce, uploads, headers, and rate limiting |

## Testing & Quality

| Document | Description |
|---|---|
| [VERCEL_QA_REPORT.md](testing/VERCEL_QA_REPORT.md) | Live production QA (`17/17 PASS`) and Lighthouse results for **v2.1.0** on Vercel (`bom1`) |
| [3D_PERFORMANCE_REPORT.md](testing/3D_PERFORMANCE_REPORT.md) | Lighthouse optimization progression, bundle budgets, and QA for the **3D redesign branch** |
| [QA_REPORT.md](testing/QA_REPORT.md) | Automated (`63/63`), isolated E2E (`65/65`), visual QA, and local Lighthouse results for the **v3.0 preview branch** |

## Current Reports & Status

| Document | Description |
|---|---|
| [PROJECT_STATUS.md](reports/PROJECT_STATUS.md) | Current implementation status across live `v2.1.0` and pending external integrations |
| [V4.1_RELEASE_REPORT.md](reports/V4.1_RELEASE_REPORT.md) | Final result of v4.1.0: checks, limitations, going back, deployment plan |
| [V4.1_RELEASE_READINESS.md](reports/V4.1_RELEASE_READINESS.md) | What was checked for v4.1.0, results, open points and release order |
| [PREMIUM_MOTION_REPORT.md](reports/PREMIUM_MOTION_REPORT.md) | Implementation, performance, tests and before/after media for the premium 3D motion branch |
| [V3.1_REFINEMENT_REPORT.md](reports/V3.1_REFINEMENT_REPORT.md) | Resolution matrix, recommendation tests, and screenshots for the `v3.1.0` refinement branch |
| [V3_PRODUCTION_RELEASE_REPORT.md](reports/V3_PRODUCTION_RELEASE_REPORT.md) | Final production release report for `v3.0.0` |
| [REPOSITORY_RESTRUCTURE_REPORT.md](reports/REPOSITORY_RESTRUCTURE_REPORT.md) | Complete before/after log of the repository organization, moves, link checks, and verification |

## Portfolio & Career Resources

| Document | Description |
|---|---|
| [CAREER_PORTFOLIO.md](portfolio/CAREER_PORTFOLIO.md) | Resume bullets, LinkedIn announcement draft, project descriptions, and skills summary |
| [INTERVIEW_PREPARATION.md](portfolio/INTERVIEW_PREPARATION.md) | 130 technical interview questions and answers across React, Node, MongoDB, AI, security, serverless, 3D and testing |
| [DEMO_SCRIPT.md](portfolio/DEMO_SCRIPT.md) | 30-second pitch through 10-minute walkthrough scripts and recording sequence |

## Release History

| Release | Date | Notes |
|---|---|---|
| [`v4.1.0`](releases/v4.1.0.md) | 2027-01-01 | **Live Production:** larger catalog, search by need, comparison by family, six products in 3D |
| [`v4.0.0`](releases/v4.0.0.md) | 2026-12-27 | Image-to-3D hero, scroll story, new viewer, one motion system, three-browser tests |
| [`v3.1.0`](releases/v3.1.0.md) | 2026-12-26 | Refined fold, single nav cart, recommendation threshold, WebGL compat, `100/100/100` A11y/BP/SEO |
| [`v3.0.0`](releases/v3.0.0.md) | 2026-12-26 | Editorial 3D Hero, procedural Three.js headphones, 360° viewer, scroll storytelling, AI slop removal |
| [`v2.1.0`](releases/v2.1.0.md) | 2026-12-26 | Serverless migration to Vercel Hobby (`bom1`), MongoDB rate-limit store, cron sweep |
| [`v2.0.0`](releases/v2.0.0.md) | 2026-12-25 | AI search, recs, compare, reviews, coupons, Google OAuth, analytics, PDF, outbox, PWA (historical Render release) |
| `v1.0.0` | 2026-12-24 | Initial hardened MVP (see [CHANGELOG.md](../CHANGELOG.md) and [archive/v1/](archive/README.md)) |

## Screenshots

| Directory | Contents | Status |
|---|---|---|
| [`screenshots/v4/production/`](screenshots/v4/production/) | Homepage, story, catalog and viewer from the live site | Historical (`v4.0.0`) |
| [`screenshots/v4.1/production/`](screenshots/v4.1/production/) | Homepage, catalog, search, comparison and 3D from the live site | **Live (`v4.1.0`)** |
| [`screenshots/v4.1/storefront/`](screenshots/v4.1/storefront/) | Storefront of the `v4.1.0` branch: desktop, tablet, phone and dark | Local, before the release |
| [`screenshots/premium-3d-motion/`](screenshots/premium-3d-motion/) | Before and after images for `v4.0.0` | Reference |
| [`screenshots/vercel/production/`](screenshots/vercel/production/) | 12 historical screenshots captured from `https://shopwise-plus.vercel.app` (`v2.1.0`) | Historical (`v2.1.0`) |
| [`screenshots/v3/preview/`](screenshots/v3/preview/) | 12 screenshots from the unmerged v3.0 frontend redesign branch | **Preview (local)** |
| [`screenshots/v2/production/`](screenshots/v2/production/) | 11 screenshots from historical Render `v2.0.0` deployment | Historical |
| [`screenshots/v2/final/`](screenshots/v2/final/), `sprint2/`, `sprint3/` | Sprint verification screenshots | Historical |
| [`screenshots/production/`](screenshots/production/) | 8 screenshots from historical Render `v1.0.0` deployment | Historical |

## Historical Archive

Superseded sprint reports, v1/v2 plans, and migration logs are preserved for engineering traceability under [archive/](archive/README.md):

- [`archive/v1/`](archive/v1/) — Initial v1.0.0 implementation, QA, deployment, and portfolio docs
- [`archive/v2/`](archive/v2/) — v2.0.0 sprint reports, implementation plans, checklists, and Render deployment report
- [`archive/render-migration/`](archive/render-migration/) — Render-to-Vercel migration plan and completion report
