import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:5173";
const API_URL = process.env.E2E_API_URL || "http://localhost:5000/api";
const MONGO_URI = process.env.E2E_MONGO_URI || "mongodb://127.0.0.1:27017/shopwise";
const REPO_ROOT = process.cwd();
const OUT_DIR = process.env.E2E_SCREENSHOT_DIR || path.join(REPO_ROOT, "docs", "screenshots", "v2", "final");
const SAVE_SCREENSHOTS = process.env.E2E_SAVE_SCREENSHOTS !== "false";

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

// Reproducible root devDependency import (no scratch directory required!)
const { chromium } = await import("playwright-core");
if (SAVE_SCREENSHOTS) fs.mkdirSync(OUT_DIR, { recursive: true });

const TS = Date.now();
const CUST_EMAIL = `qa-s4-cust-${TS}@shopwise.local`;
const CUST_PASS = `Qa-${crypto.randomBytes(6).toString("hex")}!`;
const ADMIN_EMAIL = `qa-s4-admin-${TS}@shopwise.local`;
const ADMIN_PASS = `Qa-${crypto.randomBytes(6).toString("hex")}!`;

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
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) failedRequests.push({ status: r.status(), url: r.url() });
  });

  // 1. Homepage light & dark + manifest
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.locator(".product-tile:not(.skeleton-tile)").first().waitFor({ timeout: 8000 });
  await shot(page, "01-home-light.png");
  const manifestRes = await fetch(`${BASE_URL}/manifest.webmanifest`);
  const manifest = await manifestRes.json();
  record("1. Valid PWA manifest served", manifestRes.ok && manifest.name === "Shopwise+" && manifest.display === "standalone");

  await page.getByLabel("Toggle theme").click();
  await shot(page, "02-home-dark.png");
  await page.getByLabel("Toggle theme").click();

  // 2. Service worker registration & cache safety
  await page.waitForTimeout(800);
  const swInfo = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return { supported: false };
    const reg = await navigator.serviceWorker.ready;
    const cacheKeys = await caches.keys();
    const cachedUrls = [];
    for (const k of cacheKeys) {
      const cache = await caches.open(k);
      const reqs = await cache.keys();
      for (const req of reqs) cachedUrls.push(req.url);
    }
    return { supported: true, active: Boolean(reg.active), cacheKeys, cachedUrls };
  });
  const leaksApi = swInfo.cachedUrls?.some((u) => u.includes("/api/") || u.includes("/admin") || u.includes("/orders"));
  record("2. Service worker active & excludes private APIs", swInfo.supported && swInfo.active && !leaksApi, `${swInfo.cachedUrls?.length || 0} static cached`);

  // 3. Offline fallback page
  await page.goto(`${BASE_URL}/offline.html`, { waitUntil: "networkidle" });
  const offlineVisible = await page.getByText(/offline right now/i).isVisible();
  record("3. Offline fallback page renders cleanly", offlineVisible);

  // 4. Register customer & capture key customer journey screenshots
  await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "S4 Customer", email: CUST_EMAIL, password: CUST_PASS })
  });
  await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "S4 Admin", email: ADMIN_EMAIL, password: ADMIN_PASS })
  });
  execFileSync(
    process.execPath,
    [path.join(REPO_ROOT, "server", "scripts", "promoteAdmin.js"), ADMIN_EMAIL],
    { cwd: path.join(REPO_ROOT, "server"), stdio: "pipe", env: { ...process.env, MONGO_URI } }
  );

  // Natural-language search screenshot
  await page.goto(`${BASE_URL}/products`, { waitUntil: "networkidle" });
  await page.getByLabel("Search products").fill("headphones for studying under 2000");
  await page.locator(".search-meta").waitFor({ timeout: 8000 });
  await shot(page, "03-semantic-search.png");
  record("4. Natural-language search works in lazy bundle", await page.getByText("Studio Wireless Headphones").isVisible());

  // Product comparison screenshot
  const compareButtons = page.locator(".compare-toggle");
  await page.getByLabel("Search products").fill("");
  await page.waitForTimeout(300);
  await compareButtons.nth(0).click();
  await compareButtons.nth(1).click();
  await page.getByRole("link", { name: /Compare now/i }).click();
  await page.getByRole("heading", { name: "Compare." }).waitFor({ timeout: 8000 });
  await shot(page, "04-compare.png");
  record("5. Lazy-loaded product comparison page works", true);

  // AI assistant screenshot
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.getByLabel("Open AI shopping assistant").click();
  await page.getByLabel("Ask the AI assistant").fill("gifts under 1500");
  await page.getByLabel("Send message").click();
  await page.locator(".chat-message.assistant").nth(1).waitFor({ timeout: 8000 });
  await shot(page, "05-ai-assistant.png", false);
  record("6. AI assistant grounded response works", true);
  await page.getByLabel("Close AI shopping assistant").click();

  // Login screen (shows Google fallback)
  await page.goto(`${BASE_URL}/account`, { waitUntil: "networkidle" });
  await shot(page, "06-login-oauth.png");
  await page.getByLabel("Email").fill(CUST_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(CUST_PASS);
  await page.getByRole("button", { name: /Sign in/i }).click();
  await page.getByRole("link", { name: /^Orders\s/i }).first().waitFor({ timeout: 8000 });
  await shot(page, "07-profile.png");

  // Confirm after authenticated API calls that SW cache still has ZERO private API entries
  const swAfterAuth = await page.evaluate(async () => {
    const urls = [];
    for (const k of await caches.keys()) {
      const c = await caches.open(k);
      for (const r of await c.keys()) urls.push(r.url);
    }
    return urls;
  });
  record(
    "7. Authenticated APIs excluded from SW cache",
    !swAfterAuth.some((u) => u.includes("/api/") || u.includes("/account") || u.includes("/orders"))
  );

  // Admin analytics + mobile screenshots
  const adminCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const adminPage = await adminCtx.newPage();
  adminPage.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  adminPage.on("pageerror", (e) => pageErrors.push(e.message));
  adminPage.on("response", (r) => {
    if (r.status() >= 400) failedRequests.push({ status: r.status(), url: r.url() });
  });

  await adminPage.goto(`${BASE_URL}/account`, { waitUntil: "networkidle" });
  await adminPage.getByLabel("Email").fill(ADMIN_EMAIL);
  await adminPage.getByLabel("Password", { exact: true }).fill(ADMIN_PASS);
  await adminPage.getByRole("button", { name: /Sign in/i }).click();
  await adminPage.getByRole("link", { name: /Admin Suite/i }).waitFor({ timeout: 8000 });
  await adminPage.getByRole("link", { name: /Admin Suite/i }).click();
  await adminPage.getByText("Razorpay test mode").waitFor({ timeout: 8000 });
  await shot(adminPage, "08-admin-analytics.png");
  record("8. Lazy-loaded admin analytics shows Razorpay test bucket", true);

  // Responsive checks across all 4 required viewports
  for (const vp of [
    { name: "mobile", width: 375, height: 812 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "laptop", width: 1366, height: 768 },
    { name: "desktop", width: 1920, height: 1080 }
  ]) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    const home = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    if (vp.name === "mobile") await shot(page, "09-mobile-home.png");
    record(`9. Responsive home ${vp.name} (${vp.width}x${vp.height})`, home.sw <= home.iw, `${home.sw}/${home.iw}`);
  }

  await adminPage.setViewportSize({ width: 375, height: 812 });
  await adminPage.goto(`${BASE_URL}/admin/analytics`, { waitUntil: "networkidle" });
  await adminPage.getByText("Razorpay test mode").waitFor({ timeout: 8000 });
  const adminMob = await adminPage.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  await shot(adminPage, "10-mobile-admin-analytics.png");
  record("10. Mobile admin analytics no overflow", adminMob.sw <= adminMob.iw, `${adminMob.sw}/${adminMob.iw}`);

  await adminCtx.close();
  await ctx.close();
} finally {
  await browser.close();
}

console.log(`\n=== SPRINT 4 E2E SUMMARY: ${results.filter((r) => r.ok).length}/${results.length} ===`);
console.log("Console errors:", consoleErrors.length, consoleErrors);
console.log("Page errors:", pageErrors.length, pageErrors);
console.log("Failed requests:", failedRequests.length, failedRequests);

if (results.some((r) => !r.ok) || pageErrors.length || failedRequests.length) {
  process.exitCode = 1;
}
