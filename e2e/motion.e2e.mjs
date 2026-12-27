/**
 * Motion and interaction regressions: scroll story, 3D viewer, fallbacks, reduced motion,
 * dialog focus, page transitions and responsive layout. Run: npm run test:e2e:motion
 */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { annotate } from "./lib/annotate.mjs";
import { fastGraphics, slowGraphics } from "./lib/graphics.mjs";
import { visit } from "./lib/visit.mjs";

const BASE = process.env.E2E_BASE_URL;
const API = process.env.E2E_API_URL;
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

const body = await (await fetch(`${API}/products`)).json();
const list = Array.isArray(body) ? body : body.products || body.items;
const headphones = list.find((p) => /headphones/i.test(p.name));
const pdp = `${BASE}/products/${headphones.id || headphones._id}`;

const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }) });
const results = [];

async function open(options = {}, init) {
  const context = await browser.newContext({ viewport: DESKTOP, serviceWorkers: "block", ...options });
  await context.addInitScript(() => {
    window.__draws = 0;
    for (const P of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
      if (!P) continue;
      for (const name of ["drawElements", "drawArrays"]) {
        const original = P.prototype[name];
        P.prototype[name] = function (...args) { window.__draws += 1; return original.apply(this, args); };
      }
    }
  });
  await context.addInitScript(fastGraphics);
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.setDefaultTimeout(process.env.CI ? 25000 : 10000);
  const errors = [];
  const scripts = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("request", (r) => { if (r.resourceType() === "script") scripts.push(r.url()); });
  return { page, errors, scripts, close: () => context.close() };
}

async function test(name, run) {
  try {
    await run();
    results.push([name, true]);
  } catch (error) {
    results.push([name, false, error.message.split("\n").slice(0, 6).join(" | ")]);
  }
}

const noErrors = (errors) => assert.equal(errors.length, 0, [...new Set(errors)].join(" || "));
const scrollTo = (page, y) => page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
const opacity = (page, panel) => page.locator(`[data-panel="${panel}"]`).evaluate((el) => Number(getComputedStyle(el).opacity));
const draws = (page) => page.evaluate(() => window.__draws);
const spot = (page) => page.locator(".hotspot").first().evaluate((el) => el.style.transform);
const modelReady = (page) => page.locator('.stage[data-scene="model"]').waitFor();
const activeInside = (page, selector) => page.evaluate((s) => Boolean(document.activeElement?.closest(s)), selector);
const no3d = (scripts) => !scripts.some((url) => /StageScene|studio-|ProductModelViewer/.test(url));
/** Drawing has stopped when no new draw call arrives for 400 ms. */
async function idle(page) {
  for (let i = 0; i < 40; i += 1) {
    const before = await draws(page);
    await page.waitForTimeout(400);
    if ((await draws(page)) === before) return true;
  }
  return false;
}
async function openViewer(page) {
  await page.goto(pdp);
  await page.getByRole("tab", { name: "3D view" }).click();
  await page.locator(".viewer-canvas[data-ready]").waitFor();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  assert.ok(await idle(page), "viewer stops drawing when paused");
}

const tests = {
  "hero: headline, price and actions work before 3D is loaded": async () => {
    const { page, errors, close } = await open();
    await page.route(/StageScene/, () => {});
    await page.goto(BASE, { waitUntil: "domcontentloaded" });
    await page.locator(".hero h1").waitFor();
    await page.getByText("₹1,999").first().waitFor();
    await page.locator(".hero").getByRole("button", { name: "Add to cart" }).click();
    assert.equal(await page.locator(".bag-mini-badge").textContent(), "1");
    assert.ok(await page.locator(".stage-photo img").isVisible());
    noErrors(errors);
    await close();
  },
  "story: scenes follow the scroll both ways with one canvas, and rest when idle or off screen": async () => {
    const { page, errors, close } = await open();
    await page.goto(BASE);
    await modelReady(page);
    assert.equal(await page.locator("canvas").count(), 1);
    assert.ok(await idle(page), "hero rests after its entrance");
    const range = await page.locator(".stage").evaluate((el) => el.offsetHeight - (window.innerHeight - document.querySelector(".topbar").offsetHeight));
    for (const [panel, at] of [["cushion", 0.29], ["band", 0.52], ["mic", 0.77], ["buy", 1], ["mic", 0.77], ["hero", 0]]) {
      await scrollTo(page, range * at);
      await page.waitForFunction((p) => Number(getComputedStyle(document.querySelector(`[data-panel="${p}"]`)).opacity) > 0.97, panel);
      for (const other of ["hero", "cushion", "band", "mic", "buy"].filter((p) => p !== panel)) assert.ok((await opacity(page, other)) < 0.03, `${other} hidden during ${panel}`);
    }
    const { drawn, frames } = await page.evaluate(async (distance) => {
      let drawn = 0;
      let last = window.__draws;
      for (let i = 0; i <= 60; i += 1) {
        window.scrollTo({ top: (distance * i) / 60, behavior: "instant" });
        await new Promise(requestAnimationFrame);
        if (window.__draws !== last) drawn += 1;
        last = window.__draws;
      }
      return { drawn, frames: 60 };
    }, range);
    assert.ok(drawn > frames * 0.8, `model redrawn in ${drawn} of ${frames} frames`);
    await scrollTo(page, 4200);
    assert.ok(await idle(page), "no drawing off screen");
    const before = await draws(page);
    await page.mouse.move(300, 300);
    await page.waitForTimeout(300);
    assert.equal(await draws(page), before);
    await page.getByRole("link", { name: "Products", exact: true }).first().click();
    await page.getByRole("heading", { name: "Products", exact: true, level: 1 }).waitFor();
    assert.equal(await page.locator("canvas").count(), 0, "canvas removed when leaving");
    noErrors(errors);
    await close();
  },
  "story: skip link and keyboard focus reach their targets": async () => {
    const { page, close } = await open();
    await page.goto(BASE);
    await modelReady(page);
    await page.locator(".product-tile:not(.skeleton-tile)").first().waitFor();
    await page.locator('[data-panel="buy"] button').focus();
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('[data-panel="buy"]')).opacity) > 0.97);
    await page.locator(".hero a.button").focus();
    await page.waitForFunction(() => window.scrollY === 0);
    await page.getByRole("link", { name: "Skip to products" }).click();
    const top = await page.locator("#selected-goods").evaluate((el) => el.getBoundingClientRect().top);
    assert.ok(top >= 0 && top < 200, `goods at ${top}`);
    assert.ok(await page.evaluate(() => document.activeElement.id === "selected-goods"));
    await close();
  },
  "phone: photograph only, normal scrolling, no 3D download": async () => {
    const { page, errors, scripts, close } = await open(PHONE);
    await visit(page, BASE);
    await scrollTo(page, 900);
    await page.waitForTimeout(1500);
    assert.equal(await page.locator("canvas").count(), 0);
    assert.equal(await page.locator(".stage").getAttribute("data-story"), "off");
    assert.ok(no3d(scripts), "no 3D scripts");
    for (const p of ["cushion", "band", "mic", "buy"]) assert.equal(await opacity(page, p), 1);
    noErrors(errors);
    await close();
  },
  "reduced motion: no 3D, no story, no running animations": async () => {
    const { page, scripts, errors, close } = await open({ reducedMotion: "reduce" });
    await visit(page, BASE);
    await scrollTo(page, 700);
    await page.waitForTimeout(1200);
    assert.equal(await page.locator(".stage").getAttribute("data-story"), "off");
    assert.ok(no3d(scripts));
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
    await page.getByRole("button", { name: "Toggle theme" }).click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
    await page.goto(pdp);
    await page.getByRole("tab", { name: "3D view" }).click();
    await page.getByRole("button", { name: "Spin", exact: true }).waitFor();
    assert.ok(await idle(page), "viewer does not spin on its own");
    noErrors(errors);
    await close();
  },
  "no WebGL: homepage and viewer keep the photographs": async () => {
    const { page, close } = await open({}, () => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : original.call(this, type, ...rest); };
    });
    await page.goto(BASE);
    await page.locator('.stage[data-story="off"]').waitFor();
    assert.ok(await page.locator(".stage-photo img").isVisible());
    assert.equal(await opacity(page, "mic"), 1);
    await page.goto(pdp);
    await page.getByRole("tab", { name: "3D view" }).click();
    await page.locator(".scene-fallback img").waitFor();
    assert.ok(await page.getByRole("button", { name: "Add to cart" }).first().isVisible());
    await close();
  },
  "slow graphics: homepage keeps the photograph and remembers it": async () => {
    const { page, errors, scripts, close } = await open({}, slowGraphics);
    await page.goto(BASE);
    await page.locator('.stage[data-story="off"][data-scene="photo"]').waitFor();
    assert.equal(await page.locator("canvas").count(), 0);
    assert.ok(await page.locator(".stage-photo img").isVisible());
    assert.equal(await opacity(page, "mic"), 1);
    scripts.length = 0;
    await page.reload();
    await page.locator(".hero h1").waitFor();
    await page.waitForTimeout(1500);
    assert.ok(no3d(scripts), "3D is not downloaded again in this session");
    noErrors(errors);
    await close();
  },
  "lost WebGL context: homepage returns to the photograph": async () => {
    const { page, close } = await open();
    await page.goto(BASE);
    await modelReady(page);
    await page.locator(".stage-canvas canvas").evaluate((c) => c.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
    await page.locator('.stage[data-scene="photo"][data-story="off"]').waitFor();
    assert.equal(await page.locator("canvas").count(), 0);
    await page.waitForFunction(() => getComputedStyle(document.querySelector(".stage-photo img")).opacity === "1");
    await close();
  },
  "clean-up: leaving at any moment releases WebGL, listeners and animations": async () => {
    const { page, errors, close } = await open({}, () => {
      // Count what is created and released. Anything the 3D views leave behind shows up as a remainder.
      const live = (window.__live = { contexts: new Set(), gl: {}, listeners: 0 });
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        const context = getContext.call(this, type, ...rest);
        if (/webgl/.test(type) && context) live.contexts.add(context);
        return context;
      };
      for (const kind of ["Buffer", "Texture", "Program", "Framebuffer", "Renderbuffer", "VertexArray"]) {
        const P = window.WebGL2RenderingContext.prototype;
        const [create, remove] = [P[`create${kind}`], P[`delete${kind}`]];
        const alive = (live.gl[kind] = new Set());
        P[`create${kind}`] = function (...a) { const o = create.apply(this, a); alive.add(o); return o; };
        P[`delete${kind}`] = function (o) { alive.delete(o); return remove.call(this, o); };
      }
      for (const target of [window, document]) {
        const seen = new Set();
        const [add, remove] = [target.addEventListener, target.removeEventListener];
        const key = (type, fn, o) => { seen.ids ||= new WeakMap(); if (fn && !seen.ids.has(fn)) seen.ids.set(fn, Math.random()); return `${type}|${fn && seen.ids.get(fn)}|${Boolean(o?.capture ?? o)}`; };
        target.addEventListener = function (type, fn, o) { if (!o?.once) seen.add(key(type, fn, o)); return add.call(this, type, fn, o); };
        target.removeEventListener = function (type, fn, o) { seen.delete(key(type, fn, o)); return remove.call(this, type, fn, o); };
        live[target === window ? "onWindow" : "onDocument"] = seen;
      }
    });
    const remainder = () => page.evaluate(() => ({
      contexts: [...window.__live.contexts].filter((c) => !c.isContextLost()).length,
      ...Object.fromEntries(Object.entries(window.__live.gl).map(([k, v]) => [k, v.size])),
      // three.js keeps these per renderer: scratch framebuffers, empty textures and its shadow shader.
      // They go when the context is released, which is checked above.
      ...Object.fromEntries(Object.entries({ Framebuffer: 3, Texture: 4, Program: 1 }).map(([k, own]) => [k, Math.max(0, window.__live.gl[k].size - own * window.__live.contexts.size)])),
      listeners: window.__live.onWindow.size + window.__live.onDocument.size
    }));
    const nav = (name) => page.locator(".topbar").getByRole("link", { name, exact: true }).first().click();
    const homeAndBack = async (wait) => {
      await nav("Discover");
      await page.locator(".stage").waitFor();
      await wait();
      await nav("Products");
      await page.getByRole("heading", { name: "Products", exact: true, level: 1 }).waitFor();
      await page.waitForFunction(() => !document.querySelector("canvas"));
    };
    await page.goto(`${BASE}/products`);
    await homeAndBack(() => modelReady(page)); // libraries register their own page-wide listeners once
    await page.waitForTimeout(400);
    const first = await remainder();
    assert.equal(first.contexts, 0, "context released");
    // Leave while the scene is being built, at different moments, then after it is complete.
    for (const ms of [0, 60, 120, 200, 320]) {
      await homeAndBack(async () => {
        await page.mouse.move(200 + ms, 300);
        await page.locator(".stage-canvas canvas").waitFor({ state: "attached" });
        await page.waitForTimeout(ms);
      });
    }
    await homeAndBack(() => modelReady(page));
    for (const ms of [0, 400]) {
      await page.goto(`${pdp}#keep`).catch(() => {});
      await page.getByRole("tab", { name: "3D view" }).click();
      await page.locator(".viewer-canvas").waitFor({ state: "attached" });
      await page.waitForTimeout(ms);
      await page.getByRole("tab", { name: "Studio photos" }).click();
      await page.waitForTimeout(500);
      const now = await remainder();
      assert.equal(now.contexts, 0, `viewer left after ${ms} ms releases its context`);
    }
    await page.goto(`${BASE}/products`);
    await homeAndBack(() => modelReady(page));
    const base = await remainder();
    for (let i = 0; i < 3; i += 1) await homeAndBack(() => modelReady(page));
    await page.waitForTimeout(400);
    const end = await remainder();
    assert.deepEqual(end, base, `nothing piles up: ${JSON.stringify({ base, end })}`);
    noErrors(errors);
    await close();
  },
  "viewer: drag, keyboard, zoom, reset, hotspots and fullscreen": async () => {
    const { page, errors, close } = await open();
    await openViewer(page);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    assert.ok(await idle(page));
    const home = await spot(page);
    await page.locator(".model-viewer-stage").focus();
    for (const key of ["ArrowRight", "ArrowUp", "+", "-"]) {
      const before = await spot(page);
      await page.keyboard.press(key);
      assert.ok(await idle(page));
      assert.notEqual(await spot(page), before, `${key} moves the camera`);
    }
    await page.keyboard.press("0");
    assert.ok(await idle(page));
    const near = (a, b) => a.match(/-?[\d.]+/g).every((v, i) => Math.abs(v - b.match(/-?[\d.]+/g)[i]) < 1.5);
    assert.ok(near(await spot(page), home), "0 resets the view");
    const box = await page.locator(".viewer-canvas").boundingBox();
    await page.mouse.move(box.x + box.width * 0.5, box.y + 30);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + 40, { steps: 6 });
    await page.mouse.up();
    assert.ok(await idle(page));
    assert.ok(!near(await spot(page), home), "drag turns the product");
    const y = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 240);
    await page.waitForTimeout(400);
    assert.ok((await page.evaluate(() => window.scrollY)) > y, "wheel scrolls the page");
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    assert.ok(await idle(page));
    const mic = page.getByRole("button", { name: /^Microphone/ });
    await mic.focus();
    await page.keyboard.press("Enter");
    assert.equal(await mic.getAttribute("aria-pressed"), "true");
    await page.locator(".viewer-note", { hasText: "Built-in microphone for calls" }).waitFor();
    await page.getByRole("button", { name: "Full screen", exact: true }).click();
    await page.getByRole("button", { name: "Exit full screen" }).click();
    await page.getByRole("button", { name: "Full screen", exact: true }).waitFor();
    await page.getByRole("tab", { name: "Studio photos" }).click();
    assert.equal(await page.locator("canvas").count(), 0);
    noErrors(errors);
    await close();
  },
  "gallery and full-size photo: wipe, arrows, focus and Escape": async () => {
    const { page, errors, close } = await open();
    await page.goto(pdp);
    const photo = page.locator(".detail-image.has-photo img");
    const first = await photo.getAttribute("src");
    await page.getByRole("button", { name: /next/i }).first().click();
    assert.notEqual(await photo.getAttribute("src"), first);
    await page.locator(".detail-zoom-trigger").focus();
    await page.keyboard.press("Enter");
    await page.locator(".lightbox-backdrop").waitFor();
    for (let i = 0; i < 6; i += 1) { await page.keyboard.press("Tab"); assert.ok(await activeInside(page, ".lightbox-backdrop"), "focus stays in the photo dialog"); }
    await page.keyboard.press("Escape");
    await page.locator(".lightbox-backdrop").waitFor({ state: "detached" });
    assert.ok(await activeInside(page, ".detail-zoom-trigger"), "focus returns");
    noErrors(errors);
    await close();
  },
  "mobile menu: focus is kept inside, Escape closes, focus returns": async () => {
    const { page, errors, close } = await open(PHONE);
    await page.goto(BASE);
    const trigger = page.getByRole("button", { name: /menu/i }).first();
    await trigger.focus();
    await page.keyboard.press("Enter");
    await page.locator(".mobile-nav-drawer").waitFor();
    await page.waitForFunction(() => document.activeElement.closest(".mobile-nav-drawer"));
    for (let i = 0; i < 14; i += 1) { await page.keyboard.press(i < 11 ? "Tab" : "Shift+Tab"); assert.ok(await activeInside(page, ".mobile-nav-drawer"), `tab ${i}`); }
    await page.keyboard.press("Escape");
    await page.locator(".mobile-nav-drawer").waitFor({ state: "detached" });
    assert.ok(await trigger.evaluate((el) => el === document.activeElement));
    await trigger.click();
    await page.locator(".mobile-nav-drawer").getByRole("link", { name: /products/i }).first().click();
    await page.waitForURL("**/products");
    await page.locator(".mobile-nav-drawer").waitFor({ state: "detached" });
    assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).overflow), "hidden", "scrolling is released");
    noErrors(errors);
    await close();
  },
  "cart drawer: closes with an exit, survives quick reopening": async () => {
    const { page, errors, close } = await open();
    await page.goto(`${BASE}/products`);
    await page.locator(".product-tile:not(.skeleton-tile)").first().getByRole("button", { name: "Add", exact: true }).click();
    const bag = page.getByRole("button", { name: /open cart/i });
    await bag.click();
    await page.locator(".cart-drawer").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".drawer-backdrop").getAttribute("data-state"), "closing");
    assert.ok(await page.locator(".drawer-backdrop").evaluate((el) => el.inert), "a closing drawer is out of reach");
    await bag.click({ timeout: 2000 });
    await page.waitForTimeout(500);
    assert.equal(await page.locator(".drawer-backdrop").getAttribute("data-state"), "open", "reopened during the exit");
    assert.equal(await page.locator(".cart-drawer").count(), 1);
    await page.keyboard.press("Escape");
    await page.locator(".cart-drawer").waitFor({ state: "detached" });
    assert.equal(await page.locator(".cart-ghost").count(), 0, "flying photo cleaned up");
    noErrors(errors);
    await close();
  },
  "catalog: card opens its product, Back works, filters settle, wishlist responds": async () => {
    const { page, errors, close } = await open();
    await page.goto(`${BASE}/products`);
    const tile = page.locator(".product-tile:not(.skeleton-tile)");
    await tile.first().waitFor();
    const name = await tile.nth(1).locator("h3").textContent();
    await tile.nth(1).locator(".product-image").click();
    await page.locator(".detail-copy h1", { hasText: name }).waitFor();
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    await page.waitForFunction(() => !document.documentElement.dataset.transition);
    await page.goBack();
    await tile.first().waitFor();
    const sort = page.getByLabel("Sort products");
    const options = await sort.locator("option").evaluateAll((els) => els.map((el) => el.value));
    for (const value of options) await sort.selectOption(value);
    await page.getByLabel("Filter by category").selectOption("Home");
    await page.waitForFunction(() => {
      const tiles = [...document.querySelectorAll(".product-tile:not(.skeleton-tile)")];
      return tiles.length === 2 && tiles.every((el) => getComputedStyle(el).transform === "none");
    });
    await tile.first().getByRole("button", { name: /wishlist/i }).click();
    assert.equal(await tile.first().locator(".heart.is-saved").count(), 1);
    noErrors(errors);
    await close();
  },
  "theme: switches both ways, quickly, without locking the page": async () => {
    const { page, errors, close } = await open();
    await page.goto(BASE);
    const theme = () => page.evaluate(() => document.documentElement.dataset.theme || "light");
    const start = await theme();
    const button = page.getByRole("button", { name: "Toggle theme" });
    for (let i = 0; i < 3; i += 1) await button.click();
    await page.waitForFunction(() => !document.documentElement.dataset.transition);
    assert.notEqual(await theme(), start, "three clicks end on the other theme");
    await page.locator(".hero a.button").click();
    await page.waitForURL("**/products");
    noErrors(errors);
    await close();
  }
};

for (const width of [320, 375, 768, 1024, 1366, 1920]) {
  tests[`layout ${width}px: nothing overflows sideways and layout holds still`] = async () => {
    const { page, errors, close } = await open({ viewport: { width, height: width < 768 ? 720 : 900 }, ...(width < 1024 ? { hasTouch: true, isMobile: true } : {}) }, () => {
      window.__cls = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: "layout-shift", buffered: true });
    });
    // Answers arrive late, as on a real connection, so loading states are tested too.
    await page.route("**/api/**", async (route) => { await new Promise((done) => setTimeout(done, 500)); await route.continue().catch(() => {}); });
    for (const url of [BASE, `${BASE}/products`, pdp, `${BASE}/compare`, `${BASE}/cart`, `${BASE}/account`]) {
      await visit(page, url);
      const { extra, cls } = await page.evaluate(() => ({ extra: document.documentElement.scrollWidth - document.documentElement.clientWidth, cls: window.__cls }));
      assert.ok(extra <= 0, `${url.replace(BASE, "")} overflows by ${extra}px`);
      assert.ok(cls < 0.1, `${url.replace(BASE, "")} CLS ${cls.toFixed(3)}`);
    }
    noErrors(errors);
    await close();
  };
}

const only = process.env.MOTION_ONLY;
const queue = Object.entries(tests).filter(([name]) => !only || name.includes(only));
// Three at a time locally. GitHub draws 3D on the processor, where parallel scenes starve each other.
const lanes = process.env.CI ? 1 : 3;
await Promise.all(Array.from({ length: lanes }, async () => { while (queue.length) await test(...queue.shift()); }));
await browser.close();

for (const [name, ok, why] of results) console.log(`${ok ? "PASS" : "FAIL"}  ${name}${why ? `\n      ${why}` : ""}`);
for (const [name, ok, why] of results) if (!ok) annotate(name, why);
const failed = results.filter(([, ok]) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} motion checks passed`);
process.exit(failed ? 1 : 0);
