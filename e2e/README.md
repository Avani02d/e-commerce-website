# End-to-End Browser & Lighthouse Tests

Reproducible Playwright suites covering storefront shopping, hybrid search, recommendations, product comparison, multi-turn AI assistant, reviews, coupons, Google OAuth fallback, analytics, PDF order summaries, email outbox preview, image upload validation, PWA behavior, Razorpay test mode, responsive viewports (`375`, `768`, `1366`, `1920`), and admin CRUD.

`playwright-core` and `lighthouse` are declared in the root `package.json` `devDependencies` — no temporary scratch installs required.

## Run Locally

1. Install dependencies once from the repository root:
   ```bash
   npm ci
   npm ci --prefix client
   npm ci --prefix server
   npx playwright-core install chromium
   ```
   *(On Windows, existing Chrome or Edge is auto-detected if `CHROME_PATH` is unset.)*

2. Ensure a local MongoDB instance is running on `mongodb://127.0.0.1:27017` (isolated temporary databases `shopwise_e2e_*` are created and dropped automatically — production data is never touched).

3. Build the client and run all 5 isolated suites:
   ```bash
   npm run build
   npm run test:e2e:all
   ```
   *(In CI, the client is temporarily built with `VITE_ENABLE_PAYMENTS=true` to test the mock checkout UI, then rebuilt with `VITE_ENABLE_PAYMENTS=false`.)*

4. Run a single suite with the isolated runner:
   ```bash
   node e2e/run-isolated.mjs e2e/shopwise.e2e.mjs
   node e2e/run-isolated.mjs e2e/search-recommendations.e2e.mjs
   node e2e/run-isolated.mjs e2e/reviews-coupons.e2e.mjs
   node e2e/run-isolated.mjs e2e/analytics-documents.e2e.mjs
   node e2e/run-isolated.mjs e2e/pwa-payments.e2e.mjs
   ```

5. Run the motion and interaction checks (scroll story, 3D viewer, reduced motion, WebGL fallback, focus, layout from 320 to 1920 px):
   ```bash
   npm run test:e2e:motion
   ```
   *(Set `MOTION_ONLY=viewer` to run only checks whose name contains a word.)*

6. Run the shopping journey in Chromium, Firefox and WebKit, plus an emulated Pixel 7 and iPhone 14. Build with `VITE_ENABLE_PAYMENTS=true` first, because it places a mock order:
   ```bash
   npx playwright-core install chromium firefox webkit
   npm run test:e2e:browsers
   ```
   *(Set `BROWSERS=webkit` to run one engine. Emulation is not a test on a real phone.)*

Both suites run in GitHub Actions. Its machines have no graphics card, so the output says where an image was shown instead of 3D.

7. Run local production-build Lighthouse audits:
   ```bash
   npm run audit:lighthouse
   ```

## Optional Environment Variables

- `E2E_MONGO_BASE` (default `mongodb://127.0.0.1:27017`) — base MongoDB URI for `run-isolated.mjs`
- `E2E_BASE_URL` / `E2E_API_URL` / `E2E_MONGO_URI` — used when running a suite directly against an already-running server
- `CHROME_PATH` — override auto-detected Chrome/Edge executable path
- `E2E_SAVE_SCREENSHOTS=true` or `false` — pictures go to `e2e/screenshots/` (ignored by Git). Three suites save by default: reviews-coupons, analytics-documents and pwa-payments. Published pictures in `docs/screenshots/` are never changed
