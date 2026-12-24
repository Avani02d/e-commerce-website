import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import mongoose from "../server/node_modules/mongoose/index.js";
import { createApp } from "../server/app.js";
import Product from "../server/models/Product.js";

const BASE_MONGO = process.env.E2E_MONGO_BASE || "mongodb://127.0.0.1:27017";
const DB_NAME = `shopwise_lh_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`;
const MONGO_URI = `${BASE_MONGO}/${DB_NAME}`;
const CHROME_PATH =
  process.env.CHROME_PATH ||
  [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium"
  ].find((p) => fs.existsSync(p));

process.env.NODE_ENV = "production";
process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
process.env.MONGO_URI = MONGO_URI;
process.env.PAYMENT_MODE = "disabled";
process.env.ALLOW_LIVE_PAYMENTS = "false";
process.env.EMAIL_MODE = "disabled";
process.env.IMAGE_STORAGE_MODE = "disabled";

await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
const seeded = await Product.insertMany([
  { name: "Cloud Knit Sneakers", category: "Footwear", price: 2499, stock: 12, description: "Lightweight everyday sneakers.", tags: ["sneakers", "college"], features: ["Breathable knit upper"], specs: { Material: "Knit fabric" } },
  { name: "Everyday Canvas Tote", category: "Accessories", price: 1299, stock: 24, description: "Durable carryall.", tags: ["tote", "bag"], features: ["Heavyweight canvas"], specs: { Material: "Cotton canvas" } },
  { name: "Minimal Desk Lamp", category: "Home", price: 1899, stock: 8, description: "Warm focused light.", tags: ["lamp", "study"], features: ["Focused warm illumination"], specs: { Placement: "Desk" } }
]);
const firstProductId = seeded[0]._id.toString();

const app = createApp({ serveClientDist: true, rateLimitOverrides: { api: 2000 } });
const server = await new Promise((resolve) => {
  const s = app.listen(0, "127.0.0.1", () => resolve(s));
});
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;
const outDir = path.join(process.cwd(), "e2e", "lighthouse-reports");
fs.mkdirSync(outDir, { recursive: true });

function runLighthouse(url, preset, outName) {
  const outPath = path.join(outDir, outName);
  const args = [
    path.join("node_modules", "lighthouse", "cli", "index.js"),
    url,
    "--output=json",
    `--output-path=${outPath}`,
    "--only-categories=performance,accessibility,best-practices,seo",
    "--chrome-flags=--headless=new --no-sandbox --disable-dev-shm-usage",
    "--quiet"
  ];
  if (preset === "desktop") args.push("--preset=desktop");
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: process.cwd(),
      stdio: "inherit",
      env: { ...process.env, ...(CHROME_PATH ? { CHROME_PATH } : {}) }
    });
    child.on("close", (code) => {
      if (code !== 0) return reject(new Error(`Lighthouse exited ${code} for ${outName}`));
      const report = JSON.parse(fs.readFileSync(outPath, "utf8"));
      const scores = Object.fromEntries(
        Object.entries(report.categories).map(([k, v]) => [k, Math.round((v.score || 0) * 100)])
      );
      const failedA11y = Object.values(report.audits)
        .filter((a) => a.score !== null && a.score < 1 && report.categories.accessibility.auditRefs.some((r) => r.id === a.id && r.weight > 0))
        .map((a) => a.id);
      const lcpItem = report.audits["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0];
      const audits = report.audits;
      resolve({
        page: outName,
        url,
        preset,
        scores,
        failedA11y,
        lcpEl: lcpItem?.node?.snippet || lcpItem?.node?.selector || "",
        metrics: {
          fcp: audits["first-contentful-paint"]?.displayValue,
          lcp: audits["largest-contentful-paint"]?.displayValue,
          tbt: audits["total-blocking-time"]?.displayValue,
          cls: audits["cumulative-layout-shift"]?.displayValue,
          si: audits["speed-index"]?.displayValue
        }
      });
    });
  });
}

const summary = [];
try {
  summary.push(await runLighthouse(baseUrl, "mobile", "home-mobile.json"));
  summary.push(await runLighthouse(baseUrl, "desktop", "home-desktop.json"));
  summary.push(await runLighthouse(`${baseUrl}/products`, "mobile", "products-mobile.json"));
  summary.push(await runLighthouse(`${baseUrl}/products/${firstProductId}`, "mobile", "product-detail-mobile.json"));
  console.log("\n=== LIGHTHOUSE v2.0 LOCAL PRODUCTION BUILD RESULTS ===");
  for (const row of summary) {
    console.log(
      `${row.page} (${row.preset}): Perf=${row.scores.performance} A11y=${row.scores.accessibility} BP=${row.scores["best-practices"]} SEO=${row.scores.seo} | FCP=${row.metrics.fcp} LCP=${row.metrics.lcp} TBT=${row.metrics.tbt} CLS=${row.metrics.cls} SI=${row.metrics.si}${row.failedA11y?.length ? ` | A11y issues: ${row.failedA11y.join(",")}` : ""}${row.lcpEl ? ` | LCP=${row.lcpEl}` : ""}`
    );
  }
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
}
