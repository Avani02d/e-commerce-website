# End-to-End Browser Tests

Reproducible Playwright suite covering customer checkout, mock payment verification, order cancellation/restock, AI demo fallback, responsive viewports (`375`, `768`, `1366`, `1920`), and admin dashboard CRUD.

## Run Locally

1. Start MongoDB, API (`http://localhost:5000`), and storefront (`http://localhost:5173`) with `PAYMENT_MODE=mock` and `VITE_ENABLE_PAYMENTS=true`.
2. Ensure `playwright-core` is available (no repo lockfile pollution required):
   ```powershell
   npm install --no-save playwright-core
   npm run test:e2e
   ```
   Or point to an existing `playwright-core` installation:
   ```powershell
   $env:PLAYWRIGHT_MODULE="C:\path\to\node_modules\playwright-core\index.mjs"
   npm run test:e2e
   ```
3. Optional environment variables:
   - `E2E_BASE_URL` (default `http://localhost:5173`)
   - `E2E_API_URL` (default `http://localhost:5000/api`)
   - `E2E_MONGO_URI` (default `mongodb://127.0.0.1:27017/shopwise`)
   - `CHROME_PATH` (auto-detects Chrome/Edge on Windows and Linux)
   - `E2E_SAVE_SCREENSHOTS=true` (saves screenshots to `e2e/screenshots/`, git-ignored)

The suite creates isolated `qa-*@shopwise.local` accounts with random passwords and deletes only those accounts, their orders/carts, and its temporary product in a `finally` block.
