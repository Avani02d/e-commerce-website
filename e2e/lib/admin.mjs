import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

export const BASE_URL = process.env.E2E_BASE_URL;
export const API_URL = process.env.E2E_API_URL;
if (!BASE_URL || !process.env.E2E_MONGO_URI) throw new Error("Run this suite through e2e/run-isolated.mjs");

const ROOT = process.cwd();
const SHOTS = process.env.E2E_SCREENSHOT_DIR || path.join(ROOT, "e2e", "screenshots");
const SAVE = process.env.E2E_SAVE_SCREENSHOTS === "true";
const candidates = [
  process.env.CHROME_PATH, "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"
];

export const password = `Qa-${crypto.randomBytes(6).toString("hex")}!`;

export async function api(method, route, { token, body } = {}) {
  const res = await fetch(`${API_URL}${route}`, {
    method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${route}: HTTP ${res.status} ${data.message || ""}`);
  return data;
}

export async function register(name, admin = false) {
  const email = `${name.toLowerCase().replace(/\W+/g, "-")}@shopwise.local`;
  const { token } = await api("POST", "/auth/register", { body: { name, email, password } });
  if (admin) {
    execFileSync(process.execPath, [path.join(ROOT, "server/scripts/promoteAdmin.js"), email], {
      cwd: path.join(ROOT, "server"), stdio: "pipe", env: { ...process.env, MONGO_URI: process.env.E2E_MONGO_URI }
    });
  }
  return { name, email, token };
}

/** Runs named steps. A failed step is reported and the next one still runs. */
export async function suite(title, body) {
  const results = [];
  const problems = [];
  const expected = [];
  const browser = await chromium.launch({ executablePath: candidates.find((c) => c && fs.existsSync(c)), headless: true, args: ["--no-sandbox"] });
  if (SAVE) fs.mkdirSync(SHOTS, { recursive: true });
  let current;

  async function open(options = {}) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 860 }, reducedMotion: "reduce", ...options });
    context.setDefaultTimeout(5000);
    const page = await context.newPage();
    page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d/.test(m.text()) && !expected.some((code) => m.text().includes(`status of ${code}`))) problems.push(`console: ${m.text()}`); });
    page.on("response", (r) => { if (r.status() >= 500 && !expected.includes(r.status())) problems.push(`HTTP ${r.status()} ${r.url()}`); });
    return page;
  }
  async function signIn(page, person) {
    await page.goto(`${BASE_URL}/account`);
    await page.getByLabel("Email").fill(person.email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: /Sign in/i }).click();
    await page.getByRole("button", { name: /Sign out/i }).first().waitFor();
  }
  async function step(name, work) {
    try {
      await work();
      results.push(true);
      console.log(`PASS | ${name}`);
    } catch (error) {
      results.push(false);
      console.log(`FAIL | ${name}\n       ${String(error.message).split("\n").slice(0, 6).join("\n       ")}`);
      if (current) await current.screenshot({ path: path.join(process.env.TEMP || "/tmp", `fail-${title.replace(/\W+/g, "-")}-${results.length}.png`) }).catch(() => {});
    }
  }
  async function shot(page, name, fullPage = true) {
    if (!SAVE) return;
    await page.locator(".admin-loading").waitFor({ state: "detached" });
    await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage });
  }
  const toast = (page, text) => page.locator(".toast-text", { hasText: text }).first().waitFor();
  /** A server error that a step causes on purpose. */
  const expect = (status) => expected.push(status);
  const watch = (page) => { current = page; };
  try {
    await body({ open, signIn, step, shot, toast, watch, expect });
  } catch (error) {
    results.push(false);
    console.log(`FAIL | setup: ${error.stack}`);
  } finally {
    await browser.close();
  }
  console.log(`\n=== ${title}: ${results.filter(Boolean).length}/${results.length} passed ===`);
  problems.forEach((p) => console.log(`PROBLEM | ${p}`));
  process.exitCode = results.every(Boolean) && !problems.length ? 0 : 1;
}

/** No sideways scrolling, one h1, and every control has a name. */
export async function checkPage(page) {
  const found = await page.evaluate(() => {
    const named = (el) => el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.title || el.textContent.trim() || (el.labels && [...el.labels].some((l) => l.textContent.trim()));
    const main = document.querySelector("main");
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      headings: main.querySelectorAll("h1").length,
      nameless: [...main.querySelectorAll("a, button, input, select, textarea")].filter((el) => !named(el)).map((el) => el.outerHTML.slice(0, 100))
    };
  });
  if (found.overflow > 0) throw new Error(`page scrolls sideways by ${found.overflow}px`);
  if (found.headings !== 1) throw new Error(`${found.headings} h1 elements`);
  if (found.nameless.length) throw new Error(`controls without a name: ${found.nameless.join(" | ")}`);
}
