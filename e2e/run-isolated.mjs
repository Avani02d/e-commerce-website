import { spawn } from "node:child_process";
import crypto from "node:crypto";
import path from "node:path";
import mongoose from "../server/node_modules/mongoose/index.js";
import { createApp } from "../server/app.js";
import Product from "../server/models/Product.js";

const targetScript = process.argv[2] || "e2e/shopwise.e2e.mjs";
const BASE_MONGO = process.env.E2E_MONGO_BASE || "mongodb://127.0.0.1:27017";
const DB_NAME = `shopwise_e2e_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`;
const MONGO_URI = `${BASE_MONGO}/${DB_NAME}`;

const seedProducts = [
  { name: "Cloud Knit Sneakers", category: "Footwear", price: 2499, stock: 12, description: "Lightweight everyday sneakers with a soft knit upper.", tags: ["sneakers", "shoes", "college"], features: ["Breathable knit upper", "Lightweight cushioned sole"], specs: { Material: "Knit fabric", Fit: "Regular" } },
  { name: "Everyday Canvas Tote", category: "Accessories", price: 1299, stock: 24, description: "A durable carryall for commutes, errands, and weekends.", tags: ["tote", "bag", "college", "gift"], features: ["Heavyweight canvas body"], specs: { Material: "Cotton canvas" } },
  { name: "Minimal Desk Lamp", category: "Home", price: 1899, stock: 8, description: "Warm, focused light for calm and productive spaces.", tags: ["lamp", "desk", "study", "wfh"], features: ["Focused warm illumination"], specs: { Placement: "Desk / bedside" } },
  { name: "Studio Wireless Headphones", category: "Electronics", price: 1999, stock: 14, description: "Over-ear wireless headphones for studying and WFH calls.", tags: ["headphones", "wireless", "study", "studying", "wfh", "college"], features: ["Wireless Bluetooth connectivity", "Over-ear cushioned fit", "Built-in microphone for calls"], specs: { Connectivity: "Bluetooth" } },
  { name: "Compact Laptop Sleeve", category: "Accessories", price: 899, stock: 18, description: "Slim padded sleeve for college commutes and travel.", tags: ["laptop", "sleeve", "college", "student", "affordable"], features: ["Padded lining"], specs: { Material: "Woven polyester" } },
  { name: "Ceramic Pour-Over Mug", category: "Home", price: 699, stock: 20, description: "Hand-finished matte ceramic mug for desks and gifts.", tags: ["mug", "ceramic", "gift", "affordable", "home"], features: ["Matte glaze"], specs: { Material: "Ceramic" } }
];

// Production-safe isolation: rateLimitOverrides is programmatic only (never exposed via env var).
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
process.env.MONGO_URI = MONGO_URI;
process.env.PAYMENT_MODE = "mock";
process.env.EMAIL_MODE = "preview";
process.env.IMAGE_STORAGE_MODE = "local";
delete process.env.OPENAI_API_KEY;
delete process.env.GOOGLE_CLIENT_ID;

await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
await mongoose.connection.syncIndexes();
await Product.insertMany(seedProducts);
// The catalog suite runs on all 32 products, added by the real seed code on top of the six above.
if (targetScript.includes("catalog")) {
  const { syncCatalog } = await import("../server/services/catalogSeed.js");
  await syncCatalog({ apply: true, includeIncomplete: true });
}

const app = createApp({
  serveClientDist: true,
  rateLimitOverrides: { api: 2000, auth: 200, orders: 200, payments: 200, reviews: 200, coupons: 200, ai: 200, uploads: 200 }
});

const server = await new Promise((resolve) => {
  const s = app.listen(0, "127.0.0.1", () => resolve(s));
});
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;
process.env.CLIENT_URL = baseUrl;

let exitCode = 1;
try {
  exitCode = await new Promise((resolve) => {
    const child = spawn(process.execPath, [path.resolve(targetScript)], {
      cwd: process.cwd(),
      stdio: "inherit",
      env: {
        ...process.env,
        E2E_BASE_URL: baseUrl,
        E2E_API_URL: `${baseUrl}/api`,
        E2E_MONGO_URI: MONGO_URI
      }
    });
    child.on("close", (code) => resolve(code ?? 1));
  });
} finally {
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
  console.log(`[isolated-e2e] Dropped temporary DB ${DB_NAME}; exit=${exitCode}`);
}

process.exit(exitCode);
