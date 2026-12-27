/**
 * The main shopping journey in Chromium, Firefox and WebKit, plus emulated phones.
 * Emulation copies a phone's screen, touch input and user agent. It is not a test on a real device.
 *
 * Run: npx playwright-core install chromium firefox webkit && npm run test:e2e:browsers
 * One browser only: BROWSERS=webkit npm run test:e2e:browsers
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import playwright from "playwright-core";
import { annotate } from "./lib/annotate.mjs";
import { fastGraphics } from "./lib/graphics.mjs";
import { visit } from "./lib/visit.mjs";

const BASE = process.env.E2E_BASE_URL;
const API = process.env.E2E_API_URL;
const desktop = { viewport: { width: 1440, height: 900 } };
const targets = {
  "chromium desktop": ["chromium", desktop],
  "firefox desktop": ["firefox", desktop],
  "webkit desktop": ["webkit", desktop],
  "chromium, emulated Pixel 7": ["chromium", playwright.devices["Pixel 7"]],
  "webkit, emulated iPhone 14": ["webkit", playwright.devices["iPhone 14"]]
};

const list = await (await fetch(`${API}/products`)).json();
const headphones = (Array.isArray(list) ? list : list.products || list.items).find((p) => /headphones/i.test(p.name));
const pdp = `${BASE}/products/${headphones.id || headphones._id}`;
const results = [];

async function run(label, engine, options) {
  const phone = Boolean(options.isMobile);
  const browser = await playwright[engine].launch();
  const context = await browser.newContext({ ...options, serviceWorkers: "block" });
  await context.addInitScript(fastGraphics);
  if (engine === "webkit") {
    // WebKit applies "upgrade-insecure-requests" to http://127.0.0.1 too and would ask for every file over
    // HTTPS. The test server has none, so that one directive is left out here. All others stay in force.
    await context.route((url) => url.origin === BASE, async (route) => {
      if (route.request().resourceType() !== "document") return route.fallback();
      const response = await route.fetch();
      const headers = response.headers();
      headers["content-security-policy"] = headers["content-security-policy"]?.replace(/;?\s*upgrade-insecure-requests/, "") || "";
      return route.fulfill({ response, headers });
    });
  }
  const page = await context.newPage();
  page.setDefaultTimeout(process.env.CI ? 30000 : 15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const step = async (name, fn) => {
    try {
      results.push([label, name, true, (await fn()) || ""]);
    } catch (error) {
      results.push([label, name, false, error.message.split("\n").slice(0, 4).join(" | ")]);
    }
  };
  const noOverflow = async () => {
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(extra <= 0, `page is ${extra}px too wide`);
  };
  const opacity = (panel) => page.locator(`[data-panel="${panel}"]`).evaluate((el) => Number(getComputedStyle(el).opacity));
  // Headless browsers without a graphics card may have no WebGL. The shop then promises photographs, so test that.
  await page.goto(`${BASE}/robots.txt`);
  const webgl = await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2")));

  let tooSlow = false;
  await step("hero", async () => {
    await visit(page, BASE);
    await page.getByRole("heading", { level: 1, name: "Headphones for studying and calls." }).waitFor();
    await page.locator(".hero-price", { hasText: "₹1,999" }).waitFor();
    assert.ok(await page.locator(".stage-photo img").evaluate((img) => img.complete && img.naturalWidth > 0), "photo loaded");
    await noOverflow();
    if (phone) {
      await page.waitForTimeout(1500);
      assert.equal(await page.locator("canvas").count(), 0);
      return "photo, no 3D by design";
    }
    // 3D has to appear, unless the shop itself found this machine too slow for it and said so.
    const outcome = await page.waitForFunction((has3d) => {
      if (!has3d) return "photo (no WebGL here)";
      if (document.querySelector('.stage[data-scene="model"]')) return "3D";
      return sessionStorage.getItem("shopwise-3d-too-slow") ? "photo (graphics too slow here)" : "";
    }, webgl);
    tooSlow = /too slow/.test(await outcome.jsonValue());
    return outcome.jsonValue();
  });
  await step("scroll story", async () => {
    if (await page.locator('.stage[data-story="on"]').count()) {
      const range = await page.locator(".stage").evaluate((el) => el.offsetHeight - (window.innerHeight - document.querySelector(".topbar").offsetHeight));
      for (const [panel, at] of [["cushion", 0.29], ["band", 0.52], ["mic", 0.77], ["buy", 1], ["hero", 0]]) {
        await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), range * at);
        await page.waitForFunction((p) => Number(getComputedStyle(document.querySelector(`[data-panel="${p}"]`)).opacity) > 0.97, panel);
      }
      return "five scenes, both directions";
    }
    assert.ok(phone || !webgl || tooSlow, "the story runs where 3D runs");
    for (const panel of ["cushion", "band", "mic", "buy"]) assert.equal(await opacity(panel), 1);
    return "plain sections";
  });
  await step("navigation", async () => {
    if (phone) {
      await page.getByRole("button", { name: /menu/i }).first().tap();
      await page.locator(".mobile-nav-drawer").getByRole("link", { name: /products/i }).first().tap();
      await page.locator(".mobile-nav-drawer").waitFor({ state: "detached" });
    } else await page.locator(".topbar").getByRole("link", { name: "Products", exact: true }).click();
    const tiles = page.locator(".product-tile:not(.skeleton-tile)");
    await tiles.nth(5).waitFor();
    await page.getByLabel("Search products").fill("headphones");
    await page.waitForFunction(() => document.querySelectorAll(".product-tile:not(.skeleton-tile)").length < 6);
    await noOverflow();
    await tiles.filter({ hasText: "Studio Wireless Headphones" }).locator(".product-image").click();
    await page.locator(".detail-copy h1", { hasText: "Studio Wireless Headphones" }).waitFor();
    await page.goBack();
    await page.getByRole("heading", { level: 1, name: "Products" }).waitFor();
    await page.getByRole("button", { name: "Toggle theme" }).first().click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  });
  await step("3D viewer", async () => {
    await visit(page, pdp);
    await page.getByRole("tab", { name: "3D view" }).click();
    if (!webgl) {
      await page.locator(".scene-fallback img").waitFor();
      return "photo (no WebGL here)";
    }
    await page.locator(".viewer-canvas[data-ready]").waitFor();
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    const spot = () => page.locator(".hotspot").first().evaluate((el) => el.style.transform);
    const settled = async () => {
      for (let last = ""; ; ) {
        const now = await spot();
        if (now && now === last) return now;
        last = now;
        await page.waitForTimeout(350);
      }
    };
    const still = await settled();
    await page.getByRole("button", { name: "Turn right" }).click();
    assert.notEqual(await settled(), still, "turns");
    await page.getByRole("button", { name: "Zoom in" }).click();
    await settled();
    await page.locator(".model-viewer-stage").focus();
    const before = await settled();
    await page.keyboard.press("ArrowLeft");
    assert.notEqual(await settled(), before, "arrow key turns");
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await settled();
    await noOverflow();
    return "3D";
  });
  await step("cart", async () => {
    await page.getByRole("tab", { name: "Studio photos" }).click();
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await page.getByRole("button", { name: /open cart/i }).click();
    await page.locator(".cart-drawer", { hasText: "Studio Wireless Headphones" }).waitFor();
    await page.locator(".cart-drawer").getByRole("button", { name: /increase/i }).click();
    await page.locator(".cart-drawer", { hasText: "₹3,998" }).waitFor();
    await page.keyboard.press("Escape");
    await page.locator(".cart-drawer").waitFor({ state: "detached" });
  });
  await step("checkout", async () => {
    await visit(page, `${BASE}/account`);
    await page.getByRole("button", { name: /new here|create|register|sign up/i }).first().click();
    await page.getByLabel(/name/i).first().fill("QA Browser");
    await page.getByLabel("Email").fill(`qa-${crypto.randomBytes(5).toString("hex")}@shopwise.local`);
    await page.getByLabel("Password", { exact: true }).fill(`Qa-${crypto.randomBytes(6).toString("hex")}!`);
    await page.locator("form button[type=submit]").last().click();
    await page.getByRole("heading", { name: /Hello/i }).waitFor();
    await visit(page, `${BASE}/checkout`);
    for (const [name, value] of [["Address", "12 Test Street"], ["City", "Bengaluru"], ["State", "Karnataka"], ["Postal code", "560001"]]) await page.getByLabel(name, { exact: true }).fill(value);
    await noOverflow();
    await page.locator('.checkout-form-card button[type="submit"]').click();
    await page.locator(".success-check-circle").waitFor();
    return "mock payment, temporary database";
  });
  await step("no page errors", () => {
    // three.js reports a missing WebGL itself; the shop then shows the photograph, which is checked above.
    const real = webgl ? errors : errors.filter((e) => !/WebGL/.test(e));
    assert.equal(real.length, 0, [...new Set(real)].join(" || "));
  });
  await browser.close();
}

const only = process.env.BROWSERS?.split(",").map((s) => s.trim()).filter(Boolean);
const queue = Object.entries(targets).filter(([label]) => !only || only.some((o) => label.startsWith(o)));
// GitHub draws 3D on the processor, so browsers take turns there.
await Promise.all((process.env.CI ? [0] : [0, 1]).map(async () => {
  while (queue.length) {
    const [label, [engine, options]] = queue.shift();
    await run(label, engine, options).catch((error) => results.push([label, "start", false, error.message.split("\n").slice(0, 3).join(" | ")]));
  }
}));

for (const [label, name, ok, note] of results.sort((a, b) => a[0].localeCompare(b[0]))) console.log(`${ok ? "PASS" : "FAIL"}  ${label}: ${name}${note ? ` (${note})` : ""}`);
for (const [label, name, ok, why] of results) if (!ok) annotate(`${label}: ${name}`, why);
const failed = results.filter(([, , ok]) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} browser checks passed`);
process.exit(failed ? 1 : 0);
