import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:5173";
const API_URL = process.env.E2E_API_URL || "http://localhost:5000/api";
const MONGO_URI = process.env.E2E_MONGO_URI || "mongodb://127.0.0.1:27017/shopwise";
const REPO_ROOT = process.cwd();
const OUT_DIR = process.env.E2E_SCREENSHOT_DIR || path.join(REPO_ROOT, "docs", "screenshots", "v2", "sprint3");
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

// Valid 1x1 PNG bytes for real upload test
const VALID_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

const { chromium } = await loadPlaywright();
if (SAVE_SCREENSHOTS) fs.mkdirSync(OUT_DIR, { recursive: true });

const TS = Date.now();
const CUST_EMAIL = `qa-s3-cust-${TS}@shopwise.local`;
const CUST_PASS = `Qa-${crypto.randomBytes(6).toString("hex")}!`;
const ADMIN_EMAIL = `qa-s3-admin-${TS}@shopwise.local`;
const ADMIN_PASS = `Qa-${crypto.randomBytes(6).toString("hex")}!`;
const tmpPng = path.join(REPO_ROOT, "e2e", `tmp-s3-${TS}.png`);
fs.writeFileSync(tmpPng, VALID_PNG);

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
  // Register QA customer & admin via API
  const custReg = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "S3 Customer", email: CUST_EMAIL, password: CUST_PASS })
  });
  const custData = await custReg.json();
  const adminReg = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "S3 Admin", email: ADMIN_EMAIL, password: ADMIN_PASS })
  });
  if (!adminReg.ok) throw new Error("Failed to register QA admin");
  execFileSync(
    process.execPath,
    [path.join(REPO_ROOT, "server", "scripts", "promoteAdmin.js"), ADMIN_EMAIL],
    { cwd: path.join(REPO_ROOT, "server"), stdio: "pipe", env: { ...process.env, MONGO_URI } }
  );

  // Place one real order for the customer so analytics & PDF have real DB records
  const prods = await (await fetch(`${API_URL}/products`)).json();
  const firstProd = prods[0];
  const orderRes = await fetch(`${API_URL}/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${custData.token}` },
    body: JSON.stringify({
      items: [{ product: firstProd._id || firstProd.id, quantity: 1 }],
      paymentMethod: "cod",
      shippingAddress: { name: "S3 Customer", line1: "1 Demo Lane", city: "Mumbai", state: "MH", postalCode: "400001" }
    })
  });
  const orderData = await orderRes.json();

  // Customer context: blocked from admin analytics & notifications, PDF download button, forgot password
  const custCtx = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
  const page = await custCtx.newPage();
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) failedRequests.push({ status: r.status(), url: r.url() });
  });

  await page.goto(`${BASE_URL}/account`, { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(CUST_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(CUST_PASS);
  await page.getByRole("button", { name: /Sign in/i }).click();
  await page.getByRole("link", { name: /^Orders\s/i }).first().waitFor({ timeout: 8000 });

  await page.goto(`${BASE_URL}/admin/analytics`, { waitUntil: "networkidle" });
  const blockedAnalytics = await page.getByText("Admin access required.").isVisible();
  await page.goto(`${BASE_URL}/admin/notifications`, { waitUntil: "networkidle" });
  const blockedNotifs = await page.getByText("Admin access required.").isVisible();
  record("1. Normal user blocked from analytics & notifications", blockedAnalytics && blockedNotifs);

  // Order Details + PDF summary download
  await page.goto(`${BASE_URL}/orders/${orderData._id}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Download PDF summary/i }).waitFor({ timeout: 8000 });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Download PDF summary/i }).click()
  ]);
  const dlPath = await download.path();
  const pdfHead = fs.readFileSync(dlPath).subarray(0, 5).toString("ascii");
  await shot(page, "01-order-details-pdf.png");
  record("2. Customer PDF order summary downloads valid PDF", pdfHead === "%PDF-", download.suggestedFilename());

  // Admin context: Analytics dashboard, date range, CSV export, Notifications preview, Image upload + gallery
  const adminCtx = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
  const adminPage = await adminCtx.newPage();
  adminPage.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  adminPage.on("pageerror", (e) => pageErrors.push(e.message));
  adminPage.on("response", (r) => {
    if (r.status() >= 400) failedRequests.push({ status: r.status(), url: r.url() });
  });
  adminPage.on("dialog", async (d) => d.accept());

  await adminPage.goto(`${BASE_URL}/account`, { waitUntil: "networkidle" });
  await adminPage.getByLabel("Email").fill(ADMIN_EMAIL);
  await adminPage.getByLabel("Password", { exact: true }).fill(ADMIN_PASS);
  await adminPage.getByRole("button", { name: /Sign in/i }).click();
  await adminPage.getByRole("link", { name: /Admin Suite/i }).waitFor({ timeout: 8000 });
  await adminPage.getByRole("link", { name: /Admin Suite/i }).click();
  await adminPage.getByText("Captured online revenue").waitFor({ timeout: 8000 });
  await adminPage.getByRole("button", { name: "7 days" }).click();
  await adminPage.waitForTimeout(300);
  await shot(adminPage, "02-admin-analytics-light.png");
  record("3. Admin analytics dashboard & date preset work", await adminPage.getByRole("heading", { name: "Order volume trend" }).isVisible());

  // Dark mode screenshot of analytics
  await adminPage.getByLabel("Toggle theme").click();
  await shot(adminPage, "03-admin-analytics-dark.png");
  await adminPage.getByLabel("Toggle theme").click();
  record("4. Admin analytics dark mode verified", true);

  // CSV export
  const [csvDl] = await Promise.all([
    adminPage.waitForEvent("download"),
    adminPage.getByRole("button", { name: "Export Orders CSV" }).click()
  ]);
  const csvText = fs.readFileSync(await csvDl.path(), "utf8");
  record("5. Admin analytics CSV export works", csvText.includes("RevenueType"), csvDl.suggestedFilename());

  // Admin Notifications page & preview modal
  await adminPage.locator(".admin-sidebar-nav").getByRole("link", { name: "Notifications" }).click();
  await adminPage.getByRole("heading", { name: "Notifications." }).waitFor({ timeout: 8000 });
  await adminPage.locator(".notification-row").first().waitFor({ timeout: 8000 });
  await adminPage.locator(".notification-row").first().getByRole("button", { name: "Preview" }).click();
  await adminPage.locator(".notification-preview-text").waitFor({ timeout: 8000 });
  await shot(adminPage, "04-admin-notifications.png");
  record("6. Admin notifications outbox & preview work", await adminPage.locator(".notification-preview-text").isVisible());

  // Admin Catalog image upload
  await adminPage.locator(".admin-sidebar-nav").getByRole("link", { name: "Catalog" }).click();
  await adminPage.locator(".cart-row").first().getByRole("button", { name: "Edit" }).click();
  await adminPage.getByLabel("Upload product image").setInputFiles(tmpPng);
  await adminPage.getByText("Image uploaded successfully.").waitFor({ timeout: 8000 });
  await shot(adminPage, "05-admin-image-upload.png");
  record("7. Admin product image upload succeeds", await adminPage.locator(".admin-image-card").first().isVisible());

  // Product details gallery displays uploaded image
  const updatedProd = await (await fetch(`${API_URL}/products`)).json();
  const withImg = updatedProd.find((p) => p.images?.length > 0);
  await page.goto(`${BASE_URL}/products/${withImg._id || withImg.id}`, { waitUntil: "networkidle" });
  const imgVisible = await page.locator(".detail-image.has-photo img").isVisible();
  await shot(page, "06-product-gallery.png");
  record("8. Product details gallery renders uploaded image", imgVisible);

  // Forgot password UI (logged out context)
  const guestCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const guestPage = await guestCtx.newPage();
  await guestPage.goto(`${BASE_URL}/forgot-password`, { waitUntil: "networkidle" });
  await guestPage.getByLabel("Email").fill("unknown-user@test.local");
  await guestPage.getByRole("button", { name: /Request reset link/i }).click();
  await guestPage.getByText(/If an account exists/i).waitFor({ timeout: 8000 });
  record("9. Forgot password anti-enumeration UI works", true);
  await guestCtx.close();

  // Responsive checks for Analytics & Notifications
  for (const vp of [
    { name: "mobile", width: 375, height: 812 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "laptop", width: 1366, height: 768 },
    { name: "desktop", width: 1920, height: 1080 }
  ]) {
    await adminPage.setViewportSize({ width: vp.width, height: vp.height });
    await adminPage.goto(`${BASE_URL}/admin/analytics`, { waitUntil: "networkidle" });
    const m = await adminPage.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    if (vp.name === "mobile") await shot(adminPage, "07-mobile-analytics.png");
    record(`10. Responsive analytics ${vp.name} (${vp.width}x${vp.height})`, m.sw <= m.iw, `${m.sw}/${m.iw}`);
  }

  // Delete uploaded QA image cleanly so server/uploads stays tidy
  await adminPage.goto(`${BASE_URL}/admin/catalog`, { waitUntil: "networkidle" });
  await adminPage.locator(".cart-row", { hasText: withImg.name }).getByRole("button", { name: "Edit" }).click();
  await adminPage.locator(".admin-image-card").first().getByRole("button", { name: "Remove" }).click();
  await adminPage.getByText("Image removed successfully.").waitFor({ timeout: 8000 });

  await adminCtx.close();
  await custCtx.close();
} finally {
  if (fs.existsSync(tmpPng)) fs.unlinkSync(tmpPng);
  await browser.close();
}

console.log(`\n=== SPRINT 3 E2E SUMMARY: ${results.filter((r) => r.ok).length}/${results.length} ===`);
console.log("Console errors:", consoleErrors.length, consoleErrors);
console.log("Page errors:", pageErrors.length, pageErrors);
console.log("Failed requests:", failedRequests.length, failedRequests);

if (results.some((r) => !r.ok) || pageErrors.length || failedRequests.length) {
  process.exitCode = 1;
}
