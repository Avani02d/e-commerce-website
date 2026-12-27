# Contributing to Shopwise+

Thank you for your interest in improving **Shopwise+**! Contributions—bug fixes, documentation improvements, tests, and feature ideas—are welcome.

## Development Setup

1. **Fork and clone** the repository:
   ```bash
   git clone https://github.com/Avani02d/e-commerce-website.git
   cd e-commerce-website
   ```
2. **Prerequisites:** Node.js `>= 22`, `npm`, and a local MongoDB 8 instance (`mongodb://127.0.0.1:27017`). Never connect local development or tests to the production database.
3. **Install dependencies:**
   ```bash
   npm ci
   npm ci --prefix client
   npm ci --prefix server
   ```
4. **Configure local environment variables:**
   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```
5. **Seed demo products and run locally:**
   ```bash
   npm --prefix server run seed:products -- --apply
   npm run dev
   ```

For detailed instructions, see [`docs/guides/SETUP.md`](docs/guides/SETUP.md).

## Branch Naming Conventions

Create a branch from `main` using a clear prefix:

- `feat/<short-description>` — new functionality
- `fix/<short-description>` — bug fixes
- `docs/<short-description>` — documentation improvements
- `chore/<short-description>` — refactoring, dependencies, or repository hygiene
- `test/<short-description>` — automated test additions or updates

## Coding Guidelines

- Follow existing ES module conventions (`import`/`export`).
- Keep React components focused and organized under `client/src/components/` (`admin`, `assistant`, `cart`, `common`, `product`) or `client/src/pages/`.
- Keep backend business logic inside `server/services/` rather than duplicating database logic inside controllers.
- Match exact filename casing in imports (deployments run on Linux).
- Do not commit `.env` files, credentials, database exports, or build artifacts.
- Preserve existing security controls (server-authoritative integer-paise pricing, Helmet CSP without inline scripts, strict CORS, RBAC checks, and rate limiting).

## Testing Requirements

Before opening a pull request, run the checks relevant to your change:

```bash
npm run check          # Vite build + server/API syntax checks
npm test               # Client security & DB-outage (HTTP 503) tests
npm run test:server    # Backend integration & Vercel serverless tests
npm run test:e2e:all   # All 5 isolated Playwright E2E suites (requires local MongoDB)
```

For UI changes, include desktop and mobile screenshots (light and dark mode where applicable).

## Pull Request Guidelines

- Fill out the [Pull Request template](.github/PULL_REQUEST_TEMPLATE.md).
- Keep pull requests focused and reasonably scoped.
- Document any new environment variables in `server/.env.example` or `client/.env.example`.
- Wait for GitHub Actions CI checks to pass before requesting review or merge.
- Do not force-push shared branches or overwrite existing release tags.

## Reporting Issues

Use the appropriate GitHub issue template for [bug reports](.github/ISSUE_TEMPLATE/bug_report.md), [feature requests](.github/ISSUE_TEMPLATE/feature_request.md), or [documentation improvements](.github/ISSUE_TEMPLATE/documentation.md). For security vulnerabilities, please follow [`SECURITY.md`](SECURITY.md).
