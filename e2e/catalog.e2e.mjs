/**
 * The full 32-product catalog: filters, paging, search, comparison and placeholders.
 * Run: npm run test:e2e:catalog
 */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { annotate } from "./lib/annotate.mjs";
import { fastGraphics } from "./lib/graphics.mjs";
import { MODELS } from "../client/src/components/three/models.js";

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
  "loading: the catalog holds still while products arrive": async () => {
    for (const width of [390, 768, 1366]) {
      const { page, done } = await open({ viewport: { width, height: 820 }, ...(width < 1000 ? { hasTouch: true, isMobile: true } : {}) });
      await page.addInitScript(() => {
        window.__shift = 0;
        new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__shift += e.value; })).observe({ type: "layout-shift", buffered: true });
      });
      await page.route("**/api/products", async (route) => { await new Promise((go) => { setTimeout(go, 500); }); await route.continue().catch(() => {}); });
      await catalog(page);
      await page.waitForTimeout(400);
      const shift = await page.evaluate(() => window.__shift);
      assert.ok(shift < 0.02, `${width}px moved ${shift.toFixed(3)}`);
      await done();
    }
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
  "paging: new products arrive as one short group, and at once with reduced motion": async () => {
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const { page, done } = await open({ reducedMotion });
      await catalog(page);
      await page.waitForFunction(() => document.getAnimations().every((a) => a.id !== "flip"));
      const delays = await page.evaluate(async () => {
        [...document.querySelectorAll(".show-more button")][0].click();
        await new Promise(requestAnimationFrame);
        return document.getAnimations().filter((a) => a.id === "flip").map((a) => a.effect.getTiming().delay);
      });
      if (reducedMotion === "reduce") assert.deepEqual(delays, []);
      else {
        assert.equal(delays.length, 12, "only the new products move");
        assert.ok(delays[0] === 0 && delays[1] > 0 && Math.max(...delays) <= 150, delays.join());
      }
      await done();
    }
  },
  "comparison tray: the photo travels to its place, except with reduced motion": async () => {
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const { page, done } = await open({ reducedMotion });
      await catalog(page);
      const card = tiles(page).filter({ hasText: "Studio Wireless Headphones" });
      await card.scrollIntoViewIfNeeded();
      const ghosts = await card.getByRole("button", { name: "+ Compare" }).evaluate(async (button) => {
        button.click();
        for (let i = 0; i < 4; i += 1) await new Promise(requestAnimationFrame);
        return document.querySelectorAll(".cart-ghost").length;
      });
      assert.equal(ghosts, reducedMotion === "reduce" ? 0 : 1);
      await page.waitForFunction(() => !document.querySelector(".cart-ghost"));
      assert.ok(await page.locator(".compare-chip img").isVisible());
      await done();
    }
  },
  "cart: quantity and totals roll, end as plain text, and are instant with reduced motion": async () => {
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const { page, done } = await open({ reducedMotion });
      await page.goto(`${BASE}/products/${id("studio-wireless-headphones")}`);
      await page.locator(".detail-copy").getByRole("button", { name: "Add to cart" }).click();
      await page.goto(`${BASE}/cart`);
      const total = page.locator(".cart-total strong");
      assert.equal(await total.textContent(), "₹1,999");
      const more = page.getByRole("button", { name: /^Increase quantity/ });
      const rolling = await more.evaluate(async (button) => {
        button.click();
        await new Promise(requestAnimationFrame);
        return [document.querySelectorAll(".cart-row .roll, .cart-total .roll").length, document.querySelector(".cart-total strong").innerText];
      });
      assert.deepEqual(rolling, [reducedMotion === "reduce" ? 0 : 3, "₹3,998"], "the new value is readable at once");
      for (let i = 0; i < 3; i += 1) await more.click({ delay: 0 });
      await page.waitForFunction(() => !document.querySelector(".roll"));
      assert.equal(await total.textContent(), "₹9,995");
      assert.match(await page.locator(".cart-row .quantity").textContent(), /5/);
      await done();
    }
  },
  "3D: every model opens, answers its hotspots and rests; leaving releases it": async () => {
    for (const [key, model] of Object.entries(MODELS)) {
      const extra = (model.parts || []).map((part) => (part.start ? part.whenOn : part.whenOff));
      const spots = model.spots.filter((spot) => byKey(key).features.some((feature) => spot.match.test(feature))).length;
      assert.ok(spots > 0, `${key} has a hotspot`);
      const { page, done } = await open({ reducedMotion: "reduce" });
      await page.goto(`${BASE}/products/${id(key)}?view=3d`);
      await page.locator(".viewer-canvas[data-ready]").waitFor();
      assert.equal(await page.locator("canvas").count(), 1);
      assert.equal(await page.locator(".hotspot").count(), spots, key);
      assert.ok(await page.getByText("3D illustration based on the product images.").isVisible());
      const picture = () => page.locator(".model-viewer-stage").screenshot();
      const start = await picture();
      for (let i = 0; i < spots; i += 1) {
        const spot = page.locator(".hotspot").nth(i);
        const [, note] = (await spot.getAttribute("aria-label")).split(": ");
        assert.ok(byKey(key).features.includes(note), "the note comes from the catalog");
        await spot.focus();
        await page.keyboard.press("Enter");
        assert.equal(await page.locator(".viewer-note").textContent(), note);
        assert.ok(!(await picture()).equals(start), "the camera moved");
        await page.getByRole("button", { name: "Reset" }).click();
      }
      for (const name of extra) {
        const before = await picture();
        await page.getByRole("button", { name }).click();
        await page.waitForTimeout(150);
        assert.equal(await page.getByRole("button", { name }).count(), 0, "the button now offers the opposite");
        assert.ok(!(await picture()).equals(before), name);
      }
      await page.getByRole("tab", { name: "Images" }).click();
      assert.equal(await page.locator("canvas").count(), 0);
      await done();
    }
    const { page, done } = await open();
    await page.goto(`${BASE}/products/${id("campus-backpack")}?view=3d`);
    await page.locator(".detail-copy h1").waitFor();
    assert.equal(await page.getByRole("tab", { name: "3D view" }).count(), 0, "no 3D tab without a model");
    await done();
  },
  "3D: a hotspot inside the closed earbud case opens the case": async () => {
    const { page, done } = await open({ reducedMotion: "reduce" });
    await page.goto(`${BASE}/products/${id("pocket-wireless-earbuds")}?view=3d`);
    await page.locator(".viewer-canvas[data-ready]").waitFor();
    await page.getByRole("button", { name: "Close case" }).click();
    await page.getByRole("button", { name: /^Ear tips:/ }).click();
    await page.getByRole("button", { name: "Close case" }).waitFor();
    assert.equal(await page.locator(".viewer-note").textContent(), "Three sizes of ear tip");
    await done();
  },
  "homepage showcase: buttons, dots and last click win; it never moves by itself": async () => {
    const { page, done } = await open();
    await page.goto(BASE);
    const showcase = page.locator(".showcase");
    await showcase.scrollIntoViewIfNeeded();
    const heading = showcase.getByRole("heading", { level: 3 });
    const dots = showcase.locator(".showcase-dots button");
    assert.equal(await dots.count(), 4);
    const all = await dots.evaluateAll((els) => els.map((el) => el.getAttribute("aria-label").replace("Show ", "")));
    assert.ok(!all.includes("Studio Wireless Headphones"), "the hero product is not repeated");
    await page.waitForTimeout(2500);
    assert.equal(await heading.textContent(), all[0]);
    const becomes = (name) => page.waitForFunction((n) => document.querySelector(".showcase h3").textContent === n, name);
    await showcase.getByRole("button", { name: "Next product" }).click();
    await becomes(all[1]);
    await showcase.getByRole("button", { name: "Previous product" }).click();
    await becomes(all[0]);
    await showcase.getByRole("button", { name: "Previous product" }).click();
    await becomes(all[3]);
    assert.equal(await dots.nth(3).getAttribute("aria-current"), "true");
    await dots.nth(1).click();
    await dots.nth(2).click();
    await becomes(all[2]);
    await page.waitForTimeout(500);
    assert.equal(await heading.textContent(), all[2]);
    const lamp = all.indexOf("Minimal Desk Lamp");
    assert.ok(lamp >= 0, `the lamp is in the showcase: ${all}`);
    if (lamp !== 2) await dots.nth(lamp).click();
    await becomes(all[lamp]);
    await showcase.getByRole("link", { name: "Open in 3D" }).click();
    await page.locator(".viewer-canvas[data-ready]").waitFor();
    await done();
  },
  "photos are fetched in the right size on phones and for the large homepage photo": async () => {
    for (const [path, width, file] of [["/products", 390, "480"], ["/", 1366, "1024"]]) {
      const { page, done } = await open({ viewport: { width, height: 900 } });
      // With one product in the shop it takes the large place on the homepage.
      await page.route("**/api/products", async (route) => {
        const response = await route.fetch();
        const items = await response.json();
        await route.fulfill({ response, json: items.filter((p) => p.catalogKey === "commuter-backpack") });
      });
      await page.goto(BASE + path);
      const photo = page.getByRole("img", { name: /^Commuter Backpack in graphite/ }).and(page.locator(".product-grid .primary")).first();
      await photo.scrollIntoViewIfNeeded();
      await page.waitForFunction((el) => el.complete && el.currentSrc, await photo.elementHandle());
      const { src, shown } = await photo.evaluate((el) => ({ src: el.currentSrc, shown: el.offsetWidth }));
      assert.ok(src.endsWith(`-${file}.webp`) && Number(file) >= shown, `${path}: ${src} shown ${shown} px wide`);
      await done();
    }
  },
  "homepage departments: the picture follows the cursor, not with reduced motion": async () => {
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const { page, done } = await open({ reducedMotion });
      await page.goto(BASE);
      const card = page.locator(".category-card").first();
      await card.scrollIntoViewIfNeeded();
      const box = await card.boundingBox();
      await page.mouse.move(box.x + 20, box.y + 20);
      await page.mouse.move(box.x + 24, box.y + 24);
      await page.waitForTimeout(500);
      const transform = await card.locator("img").evaluate((el) => getComputedStyle(el).transform);
      assert.equal(transform === "none", reducedMotion === "reduce", transform);
      await done();
    }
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
