import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { visit } from "./lib/visit.mjs";

const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:5173";
const SAVE_SCREENSHOTS = process.env.E2E_SAVE_SCREENSHOTS === "true";
const OUT_DIR = process.env.E2E_SCREENSHOT_DIR || path.join(process.cwd(), "e2e", "screenshots");

async function loadPlaywright() {
  try {
    return await import("playwright-core");
  } catch {
    if (process.env.PLAYWRIGHT_MODULE) {
      return await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
    }
    throw new Error("playwright-core not installed. Set PLAYWRIGHT_MODULE or run npm install --no-save playwright-core.");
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

const results = [];
const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];

function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} | ${name}${detail ? ` — ${detail}` : ""}`);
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

  // 1. Home recommendations cold-start
  await visit(page, BASE_URL);
  await page.locator(".product-tile:not(.skeleton-tile)").first().waitFor({ timeout: 10000 });
  const hasRecHeading = await page.getByRole("heading", { name: /Popular right now|Popular products|Recommended for you/i }).isVisible();
  record("1. Home renders recommendations section", hasRecHeading);

  // 2. Natural-language search with budget
  await page.getByRole("link", { name: "Products", exact: true }).click();
  await page.locator(".product-tile:not(.skeleton-tile)").first().waitFor({ timeout: 10000 });
  await page.getByLabel("Search products").fill("Best headphones for studying under ₹2,000");
  await page.locator(".search-meta").waitFor({ timeout: 8000 });
  const metaText = await page.locator(".search-meta").innerText();
  const topTitle = await page.locator(".product-tile h3").first().innerText();
  record(
    "2. Natural-language budget search",
    !metaText.includes("hybrid-local") && metaText.includes("Under ₹2,000") && topTitle.includes("Headphones"),
    `top=${topTitle}`
  );

  // 3. Typo-tolerant search
  await page.getByLabel("Search products").fill("sneekers");
  await page.waitForTimeout(500);
  const typoTop = await page.locator(".product-tile h3").first().innerText();
  record("3. Typo-tolerant search (sneekers)", typoTop.includes("Sneakers"), `top=${typoTop}`);

  // 4. Empty search result suggestions
  await page.getByLabel("Search products").fill("headphones under ₹100");
  await page.getByText(/No exact matches found/i).waitFor({ timeout: 8000 });
  const hasSuggestion = await page.getByText(/You might consider/i).isVisible();
  record("4. Empty search shows suggestions", hasSuggestion);

  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.locator(".product-tile:not(.skeleton-tile)").first().waitFor({ timeout: 8000 });

  // 5. Product details shows genuinely similar items (Accessories -> Laptop Sleeve)
  await page.locator(".product-tile h3", { hasText: "Everyday Canvas Tote" }).click();
  await page.getByRole("heading", { name: /Similar products/i }).waitFor({ timeout: 8000 });
  const similarText = await page.locator(".rec-section").innerText();
  record("5. Product details shows relevant similar products", similarText.includes("Compact Laptop Sleeve"));

  await page.getByRole("link", { name: "Discover" }).click();
  await page.getByRole("heading", { name: /Recently viewed/i }).waitFor({ timeout: 8000 });
  await page.getByRole("button", { name: "Clear history" }).click();
  await page.waitForTimeout(300);
  const cleared = !(await page.getByRole("heading", { name: /Recently viewed/i }).isVisible());
  record("6. Recently viewed & clear history", cleared);

  // 6. Product comparison (2 products)
  await page.getByRole("link", { name: "Products", exact: true }).click();
  await page.getByRole("heading", { name: "Products" }).waitFor({ timeout: 8000 });
  await page.locator(".product-tile:not(.skeleton-tile)").first().waitFor({ timeout: 8000 });
  await page.locator(".product-tile", { hasText: "Cloud Knit Sneakers" }).getByRole("button", { name: /\+ Compare/i }).click();
  await page.locator(".product-tile", { hasText: "Everyday Canvas Tote" }).getByRole("button", { name: /\+ Compare/i }).click();
  await page.getByRole("link", { name: /Compare now/i }).click();
  await page.locator(".compare-table").waitFor({ timeout: 8000 });
  const compareText = await page.locator("main").innerText();
  record("7. Product comparison page (2 items)", compareText.includes("Cloud Knit Sneakers") && compareText.includes("Everyday Canvas Tote"));
  await page.getByRole("button", { name: "Clear comparison" }).click();

  // 7. Enhanced multi-turn chatbot + product link navigation
  await page.getByLabel("Open AI shopping assistant").click();
  await page.getByRole("button", { name: /Best headphones for studying/i }).click();
  await page.locator(".chat-product-link", { hasText: "Studio Wireless Headphones" }).waitFor({ timeout: 8000 });
  await page.getByLabel("Ask the AI assistant").fill("compare sneakers and canvas tote");
  await page.getByLabel("Send message").click();
  await page.locator(".chat-message.assistant", { hasText: /Everyday Canvas Tote/i }).waitFor({ timeout: 8000 });
  await page.locator(".chat-product-link").first().click();
  await page.locator(".detail-copy h1").waitFor({ timeout: 8000 });
  record("8. Multi-turn chatbot & product link navigation", page.url().includes("/products/"));

  // 8. Dark mode & mobile overflow check
  await page.getByLabel("Toggle theme").click();
  await page.waitForFunction((t) => document.documentElement.dataset.theme === t, "dark", { timeout: 2000 }).catch(() => {});
  const darkOk = (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark";
  await page.setViewportSize({ width: 375, height: 812 });
  await visit(page, `${BASE_URL}/products`);
  const metrics = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  record("9. Dark mode & mobile 375px layout", darkOk && metrics.sw <= metrics.iw, `${metrics.sw}/${metrics.iw}`);

  await ctx.close();
} finally {
  await browser.close();
}

console.log(`\n=== SEARCH AND RECOMMENDATIONS E2E SUMMARY: ${results.filter((r) => r.ok).length}/${results.length} ===`);
console.log("Console errors:", consoleErrors.length, consoleErrors);
console.log("Page errors:", pageErrors.length, pageErrors);
console.log("Failed requests:", failedRequests.length, failedRequests);

if (results.some((r) => !r.ok) || consoleErrors.length || pageErrors.length || failedRequests.length) {
  process.exitCode = 1;
}
