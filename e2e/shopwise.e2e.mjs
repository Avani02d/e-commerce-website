import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { visit } from "./lib/visit.mjs";

const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:5173";
const API_URL = process.env.E2E_API_URL || "http://localhost:5000/api";
const MONGO_URI = process.env.E2E_MONGO_URI || "mongodb://127.0.0.1:27017/shopwise";
const REPO_ROOT = process.cwd();
const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR || path.join(REPO_ROOT, "e2e", "screenshots");
const SAVE_SCREENSHOTS = process.env.E2E_SAVE_SCREENSHOTS === "true";

async function loadPlaywright() {
  try {
    return await import("playwright-core");
  } catch {
    if (process.env.PLAYWRIGHT_MODULE) {
      return await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
    }
    throw new Error(
      "playwright-core is not installed. Run `npm install --no-save playwright-core` or set PLAYWRIGHT_MODULE to its index.mjs path."
    );
  }
}

function findBrowserExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ];
  return candidates.find((candidate) => fs.existsSync(candidate));
}

const { chromium } = await loadPlaywright();
const executablePath = findBrowserExecutable();
if (SAVE_SCREENSHOTS) fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const TS = Date.now();
const CUST_EMAIL = `qa-customer-${TS}@shopwise.local`;
const CUST_PASS = `Qa-${crypto.randomBytes(6).toString("hex")}!`;
const ADMIN_EMAIL = `qa-admin-${TS}@shopwise.local`;
const ADMIN_PASS = `Qa-${crypto.randomBytes(6).toString("hex")}!`;
const QA_PRODUCT_NAME = `QA Lamp ${TS}`;

const results = [];
const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];

function record(step, ok, detail = "") {
  results.push({ step, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} | ${step}${detail ? ` — ${detail}` : ""}`);
}

async function shot(page, name, fullPage = true) {
  if (!SAVE_SCREENSHOTS) return;
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, name), fullPage });
}

const browser = await chromium.launch({
  ...(executablePath ? { executablePath } : {}),
  headless: true,
  args: ["--no-sandbox", "--disable-setuid-sandbox"]
});

try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await context.newPage();

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("response", (res) => {
    if (res.status() >= 400) {
      failedRequests.push({ status: res.status(), url: res.url(), method: res.request().method() });
    }
  });
  page.on("dialog", async (dialog) => {
    await dialog.accept();
  });

  // 1. Home page
  await visit(page, BASE_URL);
  await page.locator(".product-tile:not(.skeleton-tile)").first().waitFor({ timeout: 8000 });
  const heroTitle = await page.locator(".hero h1").innerText();
  const cardCount = await page.locator(".product-tile:not(.skeleton-tile)").count();
  await shot(page, "01-home-light.png");
  record("1. Home page loads", cardCount >= 3 && heroTitle.includes("Headphones for studying"), `${cardCount} product tiles`);

  // 2. Dark & light theme toggle
  await page.getByLabel("Toggle theme").click();
  await page.waitForFunction((t) => document.documentElement.dataset.theme === t, "dark", { timeout: 2000 }).catch(() => {});
  const darkAttr = await page.evaluate(() => document.documentElement.dataset.theme);
  await shot(page, "02-home-dark.png");
  await page.getByLabel("Toggle theme").click();
  await page.waitForFunction((t) => document.documentElement.dataset.theme === t, "light", { timeout: 2000 }).catch(() => {});
  const lightAttr = await page.evaluate(() => document.documentElement.dataset.theme);
  record("2. Dark and light mode toggle", darkAttr === "dark" && lightAttr === "light", `${darkAttr} -> ${lightAttr}`);

  // 3. Browse, search, filter, sort
  await page.getByRole("link", { name: "Products", exact: true }).click();
  await page.getByRole("heading", { name: "Products" }).waitFor({ timeout: 8000 });
  await page.locator(".product-tile:not(.skeleton-tile)").first().waitFor({ timeout: 8000 });
  await page.getByLabel("Search products").fill("Sneakers");
  await page.locator(".search-meta").waitFor({ timeout: 8000 });
  await page.locator(".product-tile:not(.skeleton-tile)").first().waitFor({ timeout: 8000 });
  const searchCount = await page.locator(".product-tile:not(.skeleton-tile)").count();
  await page.getByLabel("Search products").fill("");
  await page.locator(".search-meta").waitFor({ state: "detached", timeout: 8000 });
  await page.locator(".product-tile:not(.skeleton-tile)").nth(1).waitFor({ timeout: 8000 });
  await page.getByLabel("Filter by category").selectOption("Footwear");
  const filterCount = await page.locator(".product-tile:not(.skeleton-tile)").count();
  await page.getByLabel("Filter by category").selectOption("All");
  await page.getByLabel("Sort products").selectOption("price-desc");
  const firstPriceDesc = await page.locator(".product-tile:not(.skeleton-tile) h3").first().innerText();
  await page.getByLabel("Sort products").selectOption("name");
  const firstNameAsc = await page.locator(".product-tile:not(.skeleton-tile) h3").first().innerText();
  await shot(page, "03-products.png");
  record(
    "3. Search, filter, and sort products",
    searchCount === 1 && filterCount === 1 && firstPriceDesc.includes("Sneakers") && firstNameAsc.includes("Ceramic"),
    `search=${searchCount}, filter=${filterCount}, desc=${firstPriceDesc}, asc=${firstNameAsc}`
  );

  // 4. Product details
  await page.locator(".product-tile h3", { hasText: "Cloud Knit Sneakers" }).click();
  await page.locator(".detail-copy h1").waitFor({ timeout: 8000 });
  const detailText = await page.locator(".detail-copy").innerText();
  await shot(page, "04-product-details.png");
  record("4. Product details page", detailText.includes("Cloud Knit Sneakers") && detailText.includes("available"), "stock displayed");

  // 5. Wishlist persistence
  await page.getByRole("button", { name: /Save to wishlist/ }).click();
  await page.getByRole("button", { name: /Saved/ }).waitFor({ timeout: 5000 });
  await page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: /Wishlist/ }).click();
  await page.getByRole("heading", { name: "Wishlist" }).waitFor({ timeout: 5000 });
  const wishCount = await page.locator(".product-tile").count();
  record("5. Wishlist persistence", wishCount === 1, `${wishCount} saved item`);

  // 6. Register, refresh persistence, sign out, sign in
  await page.getByLabel("Account").click();
  await page.getByRole("button", { name: /Create an account/i }).click();
  await page.getByLabel("Name").fill("QA Customer");
  await page.getByLabel("Email").fill(CUST_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(CUST_PASS);
  await page.getByRole("button", { name: /Create account/i }).click();
  await page.getByRole("heading", { name: /Hello, QA Customer/i }).waitFor({ timeout: 8000 });
  await visit(page, null);
  const persistedHeading = await page
    .getByRole("heading", { name: /Hello, QA Customer/i })
    .waitFor({ timeout: 8000 })
    .then(() => true)
    .catch(() => false);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(`${BASE_URL}/`);
  await page.getByLabel("Account").click();
  await page.getByLabel("Email").fill(CUST_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(CUST_PASS);
  await page.getByRole("button", { name: /Sign in/i }).click();
  await page.getByRole("heading", { name: /Hello, QA Customer/i }).waitFor({ timeout: 8000 });
  record("6. Register, refresh persistence, sign out, sign in", persistedHeading, CUST_EMAIL);

  // 7. Cart add, quantity update, remove
  await page.getByRole("link", { name: "Products", exact: true }).click();
  await page.locator(".product-tile:not(.skeleton-tile)").first().waitFor({ timeout: 8000 });
  await page.locator(".product-tile:not(.skeleton-tile)", { hasText: "Cloud Knit Sneakers" }).getByRole("button", { name: "Add" }).click();
  await page.locator(".product-tile:not(.skeleton-tile)", { hasText: "Minimal Desk Lamp" }).getByRole("button", { name: "Add" }).click();
  await page.getByRole("button", { name: /Open cart/i }).click();
  await page.getByRole("link", { name: /View full cart/i }).click();
  await page.getByRole("heading", { name: "Your cart" }).waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: "Increase quantity for Cloud Knit Sneakers" }).click();
  const afterInc = await page.locator(".cart-total strong").innerText();
  await page.getByRole("button", { name: "Decrease quantity for Cloud Knit Sneakers" }).click();
  await page.locator(".cart-row", { hasText: "Minimal Desk Lamp" }).getByRole("button", { name: "Remove" }).click();
  const afterRemove = await page.locator(".cart-total strong").innerText();
  await shot(page, "05-cart.png");
  record("7. Cart add, qty update, and remove", afterInc.includes("6,897") && afterRemove.includes("2,499"), `inc=${afterInc}, final=${afterRemove}`);

  // 8. Checkout using mock payment & order details
  await page.getByRole("link", { name: /Checkout/ }).click();
  await page.getByLabel("Address").fill("42 MG Road");
  await page.getByLabel("City").fill("Bengaluru");
  await page.getByLabel("State").fill("KA");
  await page.getByLabel("Postal code").fill("560001");
  await page.getByRole("button", { name: /Pay & place order/i }).click();
  await page.getByRole("main").getByText(/Payment verified and order placed successfully/i).waitFor({ timeout: 8000 });
  const orderRefText = await page.locator(".order-reference").innerText();
  await page.getByRole("link", { name: /View order/i }).click();
  await page.getByText(/Payment: paid \(mock\)/i).waitFor({ timeout: 8000 });
  const placedOrderId = page.url().split("/orders/")[1];
  const orderDetailText = await page.locator("main").innerText();
  await shot(page, "06-order-details-paid.png");
  record(
    "8. Checkout (mock payment) & order details",
    /paid/i.test(orderDetailText) && /Payment: paid \(mock\)/i.test(orderDetailText),
    orderRefText
  );

  // 9. Order history & status filter
  await page.getByRole("link", { name: /Back to orders/i }).click();
  await page.locator(".cart-row").first().waitFor({ timeout: 8000 });
  await page.getByLabel("Filter orders by status").selectOption("paid");
  const paidRows = await page.locator(".cart-row").count();
  await page.getByLabel("Filter orders by status").selectOption("cancelled");
  const emptyCancelled = await page.getByText("No orders match this status.").isVisible();
  await page.getByLabel("Filter orders by status").selectOption("all");
  record("9. Order history & status filter", paidRows === 1 && emptyCancelled, `paidRows=${paidRows}`);

  // 10. Cancel paid order & verify refund_pending + stock restoration
  const beforeCancelProducts = await fetch(`${API_URL}/products`).then((r) => r.json());
  const sneakersBeforeCancel = beforeCancelProducts.find((p) => p.name === "Cloud Knit Sneakers");
  await page.locator(".cart-row").first().click();
  await page.getByRole("heading", { name: "Order details" }).waitFor({ timeout: 8000 });
  await page.getByRole("button", { name: "Cancel order" }).waitFor({ timeout: 8000 });
  await page.getByRole("button", { name: "Cancel order" }).click();
  await page.getByText("Order cancelled").waitFor({ timeout: 8000 });
  await shot(page, "07-order-cancelled.png");
  const afterCancelProducts = await fetch(`${API_URL}/products`).then((r) => r.json());
  const sneakersAfterCancel = afterCancelProducts.find((p) => p.name === "Cloud Knit Sneakers");
  const cancelDetailText = await page.locator("main").innerText();
  record(
    "10. Cancel paid order, refund_pending & stock restore",
    sneakersAfterCancel.stock === sneakersBeforeCancel.stock + 1 &&
      cancelDetailText.includes("refund_pending") &&
      cancelDetailText.includes("manual review"),
    `stock ${sneakersBeforeCancel.stock} -> ${sneakersAfterCancel.stock}`
  );

  // 11. AI shopping assistant (demo fallback)
  await page.getByLabel("Open AI shopping assistant").click();
  await page.getByLabel("Ask the AI assistant").fill("footwear");
  await page.getByLabel("Send message").click();
  await page.locator(".chat-message.assistant", { hasText: /Cloud Knit Sneakers/i }).waitFor({ timeout: 8000 });
  await shot(page, "08-chatbot.png", false);
  record("11. AI shopping assistant (catalog-aware demo mode)", true, "returned Cloud Knit Sneakers");

  // 12. Normal user blocked from admin UI
  await visit(page, `${BASE_URL}/admin/orders`);
  const blockedOrders = await page.getByText("Admin access required.").isVisible();
  await visit(page, `${BASE_URL}/admin/catalog`);
  const blockedCatalog = await page.getByText("Admin access required.").isVisible();
  record("12. Normal user blocked from admin UI", blockedOrders && blockedCatalog);

  // 13. Responsive viewport checks (no horizontal overflow)
  const viewports = [
    { name: "mobile", width: 375, height: 812 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "laptop", width: 1366, height: 768 },
    { name: "desktop", width: 1920, height: 1080 }
  ];
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await visit(page, BASE_URL);
    const homeMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth
    }));
    await visit(page, `${BASE_URL}/products`);
    const prodMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth
    }));
    const ok = homeMetrics.scrollWidth <= homeMetrics.innerWidth && prodMetrics.scrollWidth <= prodMetrics.innerWidth;
    if (vp.name === "mobile" || vp.name === "tablet") {
      await visit(page, BASE_URL);
      await shot(page, `09-${vp.name}-home.png`);
    }
    record(
      `13. Responsive ${vp.name} (${vp.width}x${vp.height})`,
      ok,
      `home ${homeMetrics.scrollWidth}/${homeMetrics.innerWidth}, products ${prodMetrics.scrollWidth}/${prodMetrics.innerWidth}`
    );
  }

  // 14 & 15. Admin dashboard E2E with isolated promoted QA admin account
  const adminReg = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "QA Admin", email: ADMIN_EMAIL, password: ADMIN_PASS })
  });
  if (!adminReg.ok) {
    throw new Error(`Admin QA registration failed with HTTP ${adminReg.status}: ${await adminReg.text()}`);
  }
  execFileSync(
    process.execPath,
    [path.join(REPO_ROOT, "server", "scripts", "promoteAdmin.js"), ADMIN_EMAIL],
    { cwd: path.join(REPO_ROOT, "server"), stdio: "pipe", env: { ...process.env, MONGO_URI } }
  );

  const adminContext = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const adminPage = await adminContext.newPage();
  adminPage.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  adminPage.on("pageerror", (err) => pageErrors.push(err.message));
  adminPage.on("dialog", async (dialog) => {
    await dialog.accept();
  });

  await visit(adminPage, `${BASE_URL}/account`);
  await adminPage.getByLabel("Email").fill(ADMIN_EMAIL);
  await adminPage.getByLabel("Password", { exact: true }).fill(ADMIN_PASS);
  await adminPage.getByRole("button", { name: /Sign in/i }).click();
  await adminPage.getByRole("link", { name: /Admin (orders|dashboard|suite)/i }).waitFor({ timeout: 8000 });
  await adminPage.getByRole("link", { name: /Admin (orders|dashboard|suite)/i }).click();
  await adminPage.locator(".admin-sidebar-nav").getByRole("link", { name: "Orders" }).click();
  await adminPage.locator(".admin-table").waitFor({ timeout: 8000 });

  const summaryText = await adminPage.locator(".admin-views").innerText();
  await adminPage.getByRole("link", { name: `View order #${placedOrderId.slice(-8)}` }).click();
  await adminPage.getByRole("heading", { name: `Order #${placedOrderId.slice(-8)}` }).waitFor({ timeout: 8000 });
  const adminOrderDetail = await adminPage.locator("main").innerText();
  await shot(adminPage, "10-admin-orders.png");
  record(
    "14. Admin orders metrics & detail inspection",
    /All\s*[1-9]/.test(summaryText) && adminOrderDetail.includes(CUST_EMAIL) && adminOrderDetail.includes("Refund pending"),
    `matched order #${placedOrderId.slice(-6)}`
  );

  await adminPage.locator(".admin-sidebar-nav").getByRole("link", { name: "Dashboard" }).click();
  await adminPage.getByRole("link", { name: "Add product" }).click();
  await adminPage.getByLabel("Name", { exact: true }).fill(QA_PRODUCT_NAME);
  await adminPage.getByLabel("Category", { exact: true }).fill("Home");
  await adminPage.getByLabel("Price (₹)").fill("999");
  await adminPage.getByLabel("Stock", { exact: true }).fill("7");
  await adminPage.getByLabel("Description (optional)", { exact: true }).fill("Temporary QA product");
  await adminPage.getByRole("button", { name: /Create product/i }).click();
  await adminPage.getByText("Product created", { exact: true }).waitFor({ timeout: 8000 });
  await adminPage.locator(".admin-sidebar-nav").getByRole("link", { name: "Catalog" }).click();
  await adminPage.getByRole("link", { name: `Edit ${QA_PRODUCT_NAME}` }).click();
  // The catalog has a "Stock" filter too, so wait for the form.
  await adminPage.getByRole("heading", { name: QA_PRODUCT_NAME, level: 1 }).waitFor({ timeout: 8000 });
  await adminPage.getByLabel("Stock", { exact: true }).fill("9");
  await adminPage.getByRole("button", { name: /Save changes/i }).click();
  await adminPage.getByText("Product updated", { exact: true }).waitFor({ timeout: 8000 });
  await shot(adminPage, "11-admin-catalog.png");
  await adminPage.getByRole("button", { name: "Delete", exact: true }).click();
  await adminPage.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await adminPage.getByText(`${QA_PRODUCT_NAME} deleted`).waitFor({ timeout: 8000 });
  record("15. Admin catalog CRUD (create, edit stock, delete)", true, QA_PRODUCT_NAME);

  await adminContext.close();
  await context.close();
} finally {
  await browser.close();
  const cleanupScript = `
    import mongoose from "mongoose";
    await mongoose.connect(${JSON.stringify(MONGO_URI)});
    const db = mongoose.connection.db;
    const users = await db.collection("users").find({ email: { $in: [${JSON.stringify(CUST_EMAIL)}, ${JSON.stringify(ADMIN_EMAIL)}] } }).toArray();
    const ids = users.map((u) => u._id);
    if (ids.length) {
      await db.collection("orders").deleteMany({ user: { $in: ids } });
      await db.collection("carts").deleteMany({ user: { $in: ids } });
      await db.collection("users").deleteMany({ _id: { $in: ids } });
    }
    await db.collection("products").deleteMany({ name: ${JSON.stringify(QA_PRODUCT_NAME)} });
    await mongoose.disconnect();
    console.log("Cleanup complete for", ids.length, "QA user(s)");
  `;
  execFileSync(process.execPath, ["--input-type=module", "-e", cleanupScript], {
    cwd: path.join(REPO_ROOT, "server"),
    stdio: "inherit"
  });
}

const passed = results.filter((r) => r.ok).length;
console.log("\n=== E2E SUMMARY ===");
console.log(`Passed: ${passed}/${results.length}`);
console.log("Console errors:", consoleErrors.length, consoleErrors);
console.log("Page errors:", pageErrors.length, pageErrors);
console.log("Failed requests:", failedRequests.length, failedRequests);

if (results.some((r) => !r.ok) || consoleErrors.length || pageErrors.length || failedRequests.length) {
  process.exitCode = 1;
}
