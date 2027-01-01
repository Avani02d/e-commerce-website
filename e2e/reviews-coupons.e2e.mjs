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
const OUT_DIR = process.env.E2E_SCREENSHOT_DIR || path.join(REPO_ROOT, "e2e", "screenshots", "reviews-coupons");
const SAVE_SCREENSHOTS = process.env.E2E_SAVE_SCREENSHOTS !== "false";

async function loadPlaywright() {
  try {
    return await import("playwright-core");
  } catch {
    if (process.env.PLAYWRIGHT_MODULE) {
      return await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
    }
    throw new Error("playwright-core not installed.");
  }
}

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium"
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

const { chromium } = await loadPlaywright();
if (SAVE_SCREENSHOTS) fs.mkdirSync(OUT_DIR, { recursive: true });

const TS = Date.now();
const CUST_EMAIL = `qa-s2-cust-${TS}@shopwise.local`;
const CUST_PASS = `Qa-${crypto.randomBytes(6).toString("hex")}!`;
const ADMIN_EMAIL = `qa-s2-admin-${TS}@shopwise.local`;
const ADMIN_PASS = `Qa-${crypto.randomBytes(6).toString("hex")}!`;
const COUPON_CODE = `QA15_${String(TS).slice(-4)}`;

const results = [];
const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];

function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} | ${name}${detail ? ` — ${detail}` : ""}`);
}

async function shot(page, name, fullPage = true) {
  if (!SAVE_SCREENSHOTS) return;
  await page.screenshot({ path: path.join(OUT_DIR, name), fullPage });
}

const browser = await chromium.launch({
  ...(findBrowser() ? { executablePath: findBrowser() } : {}),
  headless: true,
  args: ["--no-sandbox", "--disable-setuid-sandbox"]
});

try {
  // Seed isolated QA customer & admin via API
  await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "S2 Customer", email: CUST_EMAIL, password: CUST_PASS })
  });
  await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "S2 Admin", email: ADMIN_EMAIL, password: ADMIN_PASS })
  });
  execFileSync(
    process.execPath,
    [path.join(REPO_ROOT, "server", "scripts", "promoteAdmin.js"), ADMIN_EMAIL],
    { cwd: path.join(REPO_ROOT, "server"), stdio: "pipe", env: { ...process.env, MONGO_URI } }
  );

  // Admin context: create coupon & test admin UI
  const adminCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const adminPage = await adminCtx.newPage();
  adminPage.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  adminPage.on("pageerror", (e) => pageErrors.push(e.message));
  adminPage.on("dialog", async (d) => d.accept());

  await visit(adminPage, `${BASE_URL}/account`);
  await adminPage.getByLabel("Email").fill(ADMIN_EMAIL);
  await adminPage.getByLabel("Password", { exact: true }).fill(ADMIN_PASS);
  await adminPage.getByRole("button", { name: /Sign in/i }).click();
  await adminPage.getByRole("link", { name: /Admin Suite/i }).waitFor({ timeout: 8000 });
  await adminPage.getByRole("link", { name: /Admin Suite/i }).click();
  await adminPage.locator(".admin-sidebar-nav").getByRole("link", { name: "Coupons" }).click();
  await adminPage.getByRole("heading", { name: "Coupons", level: 1 }).waitFor({ timeout: 8000 });
  await adminPage.getByRole("button", { name: "Create coupon" }).click();
  const couponDialog = adminPage.getByRole("dialog");
  await couponDialog.getByLabel("Code").fill(COUPON_CODE);
  await couponDialog.getByLabel("Description").fill("QA 15% off footwear");
  await couponDialog.getByLabel("Percent off").fill("15");
  await couponDialog.getByLabel("Footwear").check();
  await couponDialog.getByRole("button", { name: "Create coupon" }).click();
  await adminPage.locator(".toast-text", { hasText: `${COUPON_CODE} created` }).waitFor({ timeout: 8000 });
  await adminPage.locator(".admin-table").getByText(COUPON_CODE).waitFor({ timeout: 8000 });
  await shot(adminPage, "01-admin-coupons.png");
  record("1. Admin coupon creation", await adminPage.locator(".admin-table").getByText(COUPON_CODE).isVisible(), COUPON_CODE);

  // Customer context: check Google OAuth fallback UI, login, checkout w/ coupon, review CRUD
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("response", (r) => {
    // Allow intentional invalid-coupon 404 during negative test
    if (r.status() >= 400 && !r.url().includes("/coupons/validate")) {
      failedRequests.push({ status: r.status(), url: r.url() });
    }
  });
  page.on("dialog", async (d) => d.accept());

  await visit(page, `${BASE_URL}/account`);
  const googleFallbackBtn = await page.getByRole("button", { name: /Continue with Google/i }).isDisabled();
  await shot(page, "02-login-google-fallback.png");
  record("2. Google OAuth button gracefully disabled when unconfigured", googleFallbackBtn);

  await page.getByLabel("Email").fill(CUST_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(CUST_PASS);
  await page.getByRole("button", { name: /Sign in/i }).click();
  await page.getByRole("heading", { name: /Hello, S2 Customer/i }).waitFor({ timeout: 8000 });

  // Checkout with invalid then valid coupon
  await page.getByRole("link", { name: "Products", exact: true }).click();
  await page.getByRole("heading", { name: "Products" }).waitFor({ timeout: 8000 });
  await page.locator(".product-tile", { hasText: "Cloud Knit Sneakers" }).first().getByRole("button", { name: "Add" }).click();
  await page.getByRole("link", { name: /Checkout/ }).first().waitFor({ timeout: 1000 }).catch(() => {});
  await page.getByRole("button", { name: /Open cart/i }).click();
  await page.getByRole("link", { name: /View full cart/i }).click();
  await page.getByRole("link", { name: /Checkout/ }).click();
  await page.getByLabel(/Coupon code/).fill("BADCODE99");
  await page.getByRole("button", { name: "Apply" }).click();
  await page.getByRole("main").getByText(/Invalid coupon code/i).waitFor({ timeout: 8000 });
  await page.getByLabel(/Coupon code/).fill(COUPON_CODE);
  await page.getByRole("button", { name: "Apply" }).click();
  await page.getByText(new RegExp(`Applied ${COUPON_CODE}`)).waitFor({ timeout: 8000 });
  await shot(page, "03-checkout-coupon.png");
  record("3. Invalid coupon rejected & valid coupon applied", true, COUPON_CODE);

  await page.getByLabel("Address").fill("10 MG Road");
  await page.getByLabel("City").fill("Bengaluru");
  await page.getByLabel("State").fill("KA");
  await page.getByLabel("Postal code").fill("560001");
  await page.getByRole("button", { name: /place order/i }).click();
  await page.getByRole("main").getByText(/placed successfully/i).waitFor({ timeout: 8000 });
  await page.getByRole("link", { name: /View order/i }).click();
  await page.getByText(new RegExp(`Discount \\(${COUPON_CODE}\\)`)).waitFor({ timeout: 8000 });
  await shot(page, "04-order-details-discount.png");
  record("4. Order details displays server-calculated discount", true);

  // Submit review on Cloud Knit Sneakers & verify rating summary + edit
  await page.getByRole("link", { name: "Products", exact: true }).click();
  await page.getByRole("heading", { name: "Products" }).waitFor({ timeout: 8000 });
  await page.locator(".product-tile h3", { hasText: "Cloud Knit Sneakers" }).first().click();
  await page.getByRole("heading", { name: /Reviews & ratings/i }).waitFor({ timeout: 8000 });
  await page.getByRole("radio", { name: "5 stars" }).click();
  await page.getByLabel("Title").fill("Super comfortable");
  await page.getByRole("textbox", { name: "Review" }).fill("Really enjoying these sneakers on daily commutes.");
  await page.getByRole("button", { name: /Submit review/i }).click();
  await page.getByText("Super comfortable").waitFor({ timeout: 8000 });
  await shot(page, "05-product-reviews.png");
  record("5. Review submission & rating summary display", await page.locator(".rating-big").isVisible());

  // Edit review
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Title").fill("Updated comfort review");
  await page.getByRole("button", { name: /Update review/i }).click();
  await page.getByText("Updated comfort review").waitFor({ timeout: 8000 });
  record("6. Review edit updates UI", true);

  // Profile displays submitted review
  await page.getByLabel("Account").click();
  await page.getByText("Updated comfort review").waitFor({ timeout: 8000 });
  await shot(page, "06-profile-reviews.png");
  record("7. Profile shows submitted reviews", true);

  // Admin review moderation: hide & verify deleted cleanly
  await adminPage.locator(".admin-sidebar-nav").getByRole("link", { name: "Reviews" }).click();
  await adminPage.getByRole("heading", { name: "Reviews", level: 1 }).waitFor({ timeout: 8000 });
  await adminPage.getByRole("button", { name: "Hide: Updated comfort review" }).click();
  await adminPage.getByText("1 review hidden").waitFor({ timeout: 8000 });
  await shot(adminPage, "07-admin-reviews.png");
  record("8. Admin review moderation (hide)", true);

  // Responsive check (375, 768, 1366, 1920)
  for (const vp of [
    { name: "mobile", width: 375, height: 812 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "laptop", width: 1366, height: 768 },
    { name: "desktop", width: 1920, height: 1080 }
  ]) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await visit(page, `${BASE_URL}/products`);
    const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    if (vp.name === "mobile") await shot(page, "08-mobile-products.png");
    record(`9. Responsive ${vp.name} (${vp.width}x${vp.height})`, m.sw <= m.iw, `${m.sw}/${m.iw}`);
  }

  await ctx.close();
  await adminCtx.close();
} finally {
  await browser.close();
  const cleanup = `
    import mongoose from "mongoose";
    await mongoose.connect(${JSON.stringify(MONGO_URI)});
    const db = mongoose.connection.db;
    const users = await db.collection("users").find({ email: { $in: [${JSON.stringify(CUST_EMAIL)}, ${JSON.stringify(ADMIN_EMAIL)}] } }).toArray();
    const ids = users.map((u) => u._id);
    if (ids.length) {
      const reviews = await db.collection("reviews").find({ user: { $in: ids } }).toArray();
      const prodIds = [...new Set(reviews.map((r) => r.product))];
      await db.collection("reviews").deleteMany({ user: { $in: ids } });
      await db.collection("couponredemptions").deleteMany({ user: { $in: ids } });
      await db.collection("orders").deleteMany({ user: { $in: ids } });
      await db.collection("carts").deleteMany({ user: { $in: ids } });
      await db.collection("productviews").deleteMany({ user: { $in: ids } });
      await db.collection("users").deleteMany({ _id: { $in: ids } });
      for (const pid of prodIds) {
        const agg = await db.collection("reviews").aggregate([
          { $match: { product: pid, status: "published" } },
          { $group: { _id: "$product", avg: { $avg: "$rating" }, count: { $sum: 1 } } }
        ]).toArray();
        await db.collection("products").updateOne(
          { _id: pid },
          { $set: { ratingAverage: agg[0] ? Math.round(agg[0].avg * 100) / 100 : 0, ratingCount: agg[0]?.count || 0 } }
        );
      }
    }
    await db.collection("coupons").deleteMany({ code: ${JSON.stringify(COUPON_CODE)} });
    await mongoose.disconnect();
    console.log("QA cleanup complete for", ids.length, "user(s)");
  `;
  execFileSync(process.execPath, ["--input-type=module", "-e", cleanup], {
    cwd: path.join(REPO_ROOT, "server"),
    stdio: "inherit"
  });
}

console.log(`\n=== REVIEWS AND COUPONS E2E SUMMARY: ${results.filter((r) => r.ok).length}/${results.length} ===`);
console.log("Console errors:", consoleErrors.length, consoleErrors);
console.log("Page errors:", pageErrors.length, pageErrors);
console.log("Unexpected failed requests:", failedRequests.length, failedRequests);

if (results.some((r) => !r.ok) || pageErrors.length || failedRequests.length) {
  process.exitCode = 1;
}
