/**
 * The full 32-product catalog: filters, paging, search, comparison and placeholders.
 * Run: npm run test:e2e:catalog
 */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { annotate } from "./lib/annotate.mjs";
import { fastGraphics } from "./lib/graphics.mjs";

const BASE = process.env.E2E_BASE_URL;
const API = process.env.E2E_API_URL;
const products = await (await fetch(`${API}/products`)).json();
const byKey = (key) => products.find((p) => p.catalogKey === key);
const id = (key) => String(byKey(key)._id);
const link = (...keys) => `${BASE}/compare?ids=${keys.map(id).join(",")}`;
const HEADPHONES = ["commute-on-ear-headphones", "studio-wireless-headphones", "quiet-over-ear-headphones", "listening-room-headphones"];

const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }) });
const results = [];

async function open(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: "block", ...options });
  await context.addInitScript(fastGraphics);
  const page = await context.newPage();
  page.setDefaultTimeout(process.env.CI ? 25000 : 10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  return { page, done: async () => { assert.deepEqual([...new Set(errors)], []); await context.close(); } };
}
const tiles = (page) => page.locator(".product-tile:not(.skeleton-tile)");
const names = (page) => tiles(page).locator("h3").allInnerTexts();
async function catalog(page) {
  await page.goto(`${BASE}/products`);
  await tiles(page).first().waitFor();
}
async function search(page, text) {
  await page.getByLabel("Search products").fill(text);
  await page.locator(".search-meta").waitFor();
  await tiles(page).first().waitFor();
}
const rowText = (page, label) => page.locator(".compare-table tbody tr", { has: page.getByRole("rowheader", { name: label, exact: true }) }).locator("td").allInnerTexts();
const columnNames = (page) => page.locator(".compare-names a").allInnerTexts();

const tests = {
  "paging: 12 at a time, focus moves to the first new product": async () => {
    const { page, done } = await open();
    await catalog(page);
    assert.equal(await tiles(page).count(), 12);
    await page.getByRole("button", { name: "Show 12 more" }).click();
    assert.equal(await tiles(page).count(), 24);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll(".product-tile")].indexOf(document.activeElement.closest(".product-tile"))), 12);
    await page.getByRole("button", { name: "Show 8 more" }).click();
    assert.equal(await tiles(page).count(), 32);
    assert.equal(await page.locator(".show-more").count(), 0);
    assert.equal(new Set(await names(page)).size, 32);
    await done();
  },
  "filters: department, type, budget and stock work together and reset": async () => {
    const { page, done } = await open();
    await catalog(page);
    await page.getByLabel("Filter by category").selectOption("Home");
    assert.deepEqual((await page.getByLabel("Filter by type").locator("option").allInnerTexts()).sort(), ["All types", "Desk lamps", "Mugs and tumblers"]);
    await page.getByLabel("Filter by type").selectOption("mugs");
    assert.equal(await tiles(page).count(), 4);
    await page.getByLabel("Filter by budget").selectOption("1000");
    assert.equal(await tiles(page).count(), 3);
    await page.getByLabel("Filter by category").selectOption("Footwear");
    await page.getByLabel("Filter by budget").selectOption("");
    assert.equal(await tiles(page).count(), 5, "a type from another department is dropped");
    await page.getByRole("button", { name: "Clear filters" }).click();
    assert.equal(await tiles(page).count(), 12);
    await done();
  },
  "search: the five example questions": async () => {
    const { page, done } = await open();
    await catalog(page);
    for (const [question, first, count] of [
      ["Headphones under ₹3,000", /Headphones/, 2],
      ["Laptop sleeves suitable for a 15-inch laptop", /Weatherproof Laptop Sleeve/, 2],
      ["Insulated mugs for travelling", /Insulated Travel Tumbler/, 2],
      ["Affordable backpacks for college students", /Campus Backpack/, 3],
      ["Compare wireless headphones with longer battery life", /Listening Room Headphones/, 4]
    ]) {
      await page.getByLabel("Search products").fill("");
      await page.locator(".search-meta").waitFor({ state: "detached" });
      await search(page, question);
      assert.equal(await tiles(page).count(), count, question);
      assert.match((await names(page))[0], first);
    }
    assert.match(await page.locator(".search-meta").innerText(), /Sorted by battery life/);
    await page.getByRole("button", { name: "Compare these 4" }).click();
    await page.locator(".compare-names").waitFor();
    assert.equal((await columnNames(page)).length, 4);
    await done();
  },
  "comparison: 2, 3 and 4 products from a shared link, in its order": async () => {
    for (const n of [2, 3, 4]) {
      const { page, done } = await open();
      const keys = HEADPHONES.slice(0, n).reverse();
      await page.goto(link(...keys));
      await page.locator(".compare-names").waitFor();
      assert.deepEqual(await columnNames(page), keys.map((k) => byKey(k).name));
      assert.equal((await rowText(page, "Battery life")).length, n);
      await done();
    }
  },
  "comparison: differences only, priorities and their explanation": async () => {
    const { page, done } = await open();
    await page.goto(link(...HEADPHONES));
    await page.locator(".compare-names").waitFor();
    assert.match(await page.locator(".priority-result").innerText(), /Choose one or more/);
    await page.getByRole("button", { name: "Battery life" }).click();
    assert.match(await page.locator(".priority-result").innerText(), /Listening Room Headphones matches your choice best/);
    await page.getByRole("button", { name: "Lower weight" }).click();
    await page.getByText("How this is worked out").click();
    assert.match(await page.locator(".priority-result li").first().innerText(), /battery life \d+, lower weight \d+/);
    const charging = page.getByRole("rowheader", { name: "Charging", exact: true });
    assert.equal(await charging.count(), 1);
    await page.getByLabel("Show differences only").check();
    assert.equal(await charging.count(), 0);
    assert.equal(await page.getByRole("rowheader", { name: "Battery life", exact: true }).count(), 1);
    await done();
  },
  "comparison: missing values, removing a product, leaving": async () => {
    const { page, done } = await open();
    await page.goto(link("ceramic-pour-over-mug", "insulated-travel-tumbler", "double-wall-glass-mug"));
    await page.locator(".compare-names").waitFor();
    assert.equal((await rowText(page, "Keeps drinks hot"))[0].trim(), "Not listed");
    await page.getByRole("button", { name: "Remove Insulated Travel Tumbler from comparison" }).click();
    await page.waitForFunction(() => document.querySelectorAll(".compare-names a").length === 2);
    await page.waitForFunction((gone) => !location.href.includes(gone), id("insulated-travel-tumbler"));
    await page.getByRole("button", { name: "Clear comparison" }).click();
    await page.getByRole("heading", { name: "Select 2 to 4 products." }).waitFor();
    await done();
  },
  "comparison: different kinds of products share only common values": async () => {
    const { page, done } = await open();
    await page.goto(link("campus-backpack", "ceramic-pour-over-mug"));
    await page.locator(".compare-names").waitFor();
    assert.match(await page.locator(".compare-intro").innerText(), /different kinds of products/);
    assert.equal(await page.getByRole("rowheader", { name: "Pockets", exact: true }).count(), 0);
    assert.equal((await rowText(page, "Weight")).length, 2);
    await done();
  },
  "comparison: names stay visible on desktop; phones show two products": async () => {
    const desktop = await open();
    await desktop.page.goto(link(...HEADPHONES));
    await desktop.page.locator(".compare-names").waitFor();
    await desktop.page.evaluate(() => document.querySelector(".compare-table tbody tr:nth-child(6)").scrollIntoView({ block: "center", behavior: "instant" }));
    assert.ok(await desktop.page.locator(".compare-names a").first().evaluate((el) => { const box = el.getBoundingClientRect(); return document.elementFromPoint(box.left + 5, box.top + 5) === el; }));
    await desktop.done();
    const phone = await open({ viewport: { width: 375, height: 800 }, hasTouch: true, isMobile: true });
    await phone.page.goto(link(...HEADPHONES));
    await phone.page.locator(".compare-names").waitFor();
    assert.ok(await phone.page.locator(".compare-names th:not(.compare-corner)").nth(1).evaluate((el) => el.getBoundingClientRect().right <= innerWidth + 1), "two columns fit");
    assert.ok(await phone.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "page does not overflow");
    await phone.done();
  },
  "comparison: columns slide, and stay still with reduced motion": async () => {
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const { page, done } = await open({ reducedMotion });
      await page.goto(link(...HEADPHONES));
      await page.locator(".compare-names").waitFor();
      const moving = await page.evaluate(async () => {
        document.querySelector(".compare-remove").click();
        for (let i = 0; i < 20; i += 1) {
          await new Promise(requestAnimationFrame);
          if (document.getAnimations().some((a) => a.id === "table-flip")) return true;
        }
        return false;
      });
      assert.equal(moving, reducedMotion === "no-preference");
      await done();
    }
  },
  "product page: typed values, demo note, placeholder and comparison link": async () => {
    const { page, done } = await open();
    await page.goto(`${BASE}/products/${id("quiet-over-ear-headphones")}`);
    await page.locator(".detail-copy h1").waitFor();
    assert.match(await page.locator(".detail-specs-card").innerText(), /fictional[\s\S]*Battery life\s*40 h/);
    assert.ok(await page.locator(".detail-gallery .image-placeholder").getByText("Development placeholder").isVisible());
    await page.getByRole("link", { name: "Compare these headphones" }).click();
    await page.locator(".compare-names").waitFor();
    assert.equal((await columnNames(page)).length, 4);
    await done();
  },
  "product page: a view is counted once per visit": async () => {
    const { page, done } = await open();
    const url = `${API}/products/${id("campus-backpack")}`;
    const views = async () => (await (await fetch(url)).json()).viewCount;
    const start = await views();
    for (let i = 0; i < 2; i += 1) {
      await page.goto(`${BASE}/products/${id("campus-backpack")}`);
      await page.locator(".rec-section").waitFor();
    }
    assert.equal(await views(), start + 1);
    await done();
  },
  "homepage: finished products first, and the 3D stage shows its own product": async () => {
    const { page, done } = await open();
    await page.goto(BASE);
    await page.locator("#selected-goods .product-tile:not(.skeleton-tile)").first().waitFor();
    assert.equal(await page.locator("#selected-goods .product-tile").count(), 6);
    assert.equal(await page.locator("#selected-goods .image-placeholder").count(), 0);
    assert.equal(await page.locator(`.stage a[href*="${id("studio-wireless-headphones")}"]`).count() > 0, true);
    await done();
  }
};

const queue = Object.entries(tests).filter(([name]) => !process.env.CATALOG_ONLY || name.includes(process.env.CATALOG_ONLY));
await Promise.all(Array.from({ length: process.env.CI ? 1 : 3 }, async () => {
  while (queue.length) {
    const [name, run] = queue.shift();
    try { await run(); results.push([name, true]); } catch (error) { results.push([name, false, error.message.split("\n").slice(0, 8).join(" | ")]); }
  }
}));
await browser.close();
for (const [name, ok, why] of results) { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${why ? `\n      ${why}` : ""}`); if (!ok) annotate(name, why); }
const failed = results.filter(([, ok]) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} catalog checks passed`);
process.exit(failed ? 1 : 0);
