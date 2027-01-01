# Testing

| What | Command | Needs |
|---|---|---|
| Build and syntax | `npm run check` | nothing |
| Client, and the server without a database | `npm test` | nothing |
| Server | `npm run test:server` | MongoDB, `TEST_MONGO_URI` |
| Shopping journeys, five suites | `npm run test:e2e:all` | MongoDB, browser, payment build |
| Catalog, search, comparison, 3D | `npm run test:e2e:catalog` | the same |
| Admin area, two suites | `npm run test:e2e:admin` | the same |
| Motion, 3D fallbacks, focus, layout | `npm run test:e2e:motion` | the same |
| Chromium, Firefox and WebKit | `npm run test:e2e:browsers` | the same, all three engines |
| Lighthouse, local build | `npm run audit:lighthouse` | browser |

**Payment build:** the browser tests place mock orders, so build the client with `VITE_ENABLE_PAYMENTS=true` first. Build it again with `false` afterwards.

```bash
# Unix shell
export TEST_MONGO_URI=mongodb://127.0.0.1:27017
VITE_ENABLE_PAYMENTS=true npm run build
```

```powershell
# PowerShell
$env:TEST_MONGO_URI = "mongodb://127.0.0.1:27017"
$env:VITE_ENABLE_PAYMENTS = "true"; npm run build; Remove-Item Env:VITE_ENABLE_PAYMENTS
```

Every suite creates its own temporary database and removes it again. No test uses production data.

Pictures taken by browser tests go to `e2e/screenshots/`, which Git ignores. The published pictures in `docs/screenshots/` are never touched.

## Server tests

| File in `server/tests/` | Covers |
|---|---|
| `api.test.js` | Accounts, orders, stock, payments, webhooks, access rules |
| `search-recommendations.test.js` | Search, recommendations, comparison, assistant |
| `reviews-coupons-oauth.test.js` | Reviews, coupons, sign-in with Google |
| `analytics-documents-email.test.js` | Analytics, CSV, PDF, email list, password reset, images |
| `security-integrations.test.js` | Payment modes, sessions, uploads, older data, service worker |
| `v4-catalog.test.js`, `catalog-scripts.test.js` | Products, families, seeding, adding and undoing |
| `admin-catalog.test.js`, `admin-operations.test.js` | Admin area, roles, simultaneous changes, every administrator route |
| `release.test.js` | The live shop's settings, index scripts |
| `vercel-serverless.test.js` | The function that Vercel runs |
| `db-outage.test.js` | Clear answers when the database is down |

## Browser tests

[e2e/README.md](../../e2e/README.md) lists the suites and their options.

## Continuous integration

`.github/workflows/ci.yml` runs for every pull request and every push to `main`. It has two jobs: `validate` runs the build, all suites above except the three-browser one, a search for secrets, a start of the API and `npm audit`. `Chromium, Firefox and WebKit` runs the shopping journey in all three.

Pushing a branch without a pull request, or a tag, does not start it. The same commit was already tested in its pull request or on `main`.

## Not covered

Real phones and Safari itself: see the [device checklist](../testing/DEVICE_CHECKLIST_V4.1.md).
