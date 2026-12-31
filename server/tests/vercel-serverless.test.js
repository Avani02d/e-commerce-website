import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import http from "node:http";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { createApp } from "../app.js";
import { connectDB, isDatabaseConnected, resetDatabaseCache } from "../config/db.js";
import { validateEnv } from "../config/env.js";
import { CATALOG } from "../data/catalog.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import RateLimitCounter from "../models/RateLimitCounter.js";
import User from "../models/User.js";
import { isComplete } from "../services/catalogSeed.js";
import { buildOrderPdfBuffer } from "../services/invoiceService.js";
import { reconcileExpiredOrdersIfDue, releaseExpiredOrders, resetReconcileThrottle } from "../services/reservationService.js";
import vercelHandler from "../../api/index.js";

const BASE_MONGO_URI = (process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017").replace(/\/$/, "");
const TEST_DB = `${BASE_MONGO_URI}/shopwise_vercel_test_${Date.now()}`;

function startServer(listener) {
  return new Promise((resolve) => {
    const server = http.createServer(listener);
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function closeServer(server) {
  return new Promise((resolve) => server.close(resolve));
}

describe("Shopwise+ Vercel Serverless Adaptation", () => {
  const originalEnv = { ...process.env };
  let user;
  let product;

  before(async () => {
    process.env.NODE_ENV = "test";
    process.env.MONGO_URI = TEST_DB;
    process.env.JWT_SECRET = "serverless-test-jwt-secret-at-least-32-chars";
    process.env.PAYMENT_MODE = "disabled";
    process.env.EMAIL_MODE = "disabled";
    process.env.IMAGE_STORAGE_MODE = "disabled";
    resetDatabaseCache();

    // Concurrent cold-start calls share a single connection promise.
    const results = await Promise.all([connectDB({ uri: TEST_DB }), connectDB({ uri: TEST_DB }), connectDB({ uri: TEST_DB })]);
    assert.deepEqual(results, [true, true, true]);
    assert.equal(isDatabaseConnected(), true);

    user = await User.create({
      name: "Serverless QA",
      email: `serverless-${Date.now()}@shopwise.test`,
      password: "StrongPassword123!",
      role: "user"
    });
    product = await Product.create({
      name: "Serverless Test Headphones",
      description: "Audio item for serverless regression test",
      category: "Audio",
      price: 1999,
      stock: 5,
      soldCount: 2
    });
  });

  after(async () => {
    process.env = { ...originalEnv };
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
    resetDatabaseCache();
  });

  it("recovers from a failed MongoDB connection attempt on next call", async () => {
    resetDatabaseCache();
    await mongoose.disconnect();

    const failed = await connectDB({ uri: "invalid-mongo-uri" });
    assert.equal(failed, false);
    assert.equal(isDatabaseConnected(), false);

    const recovered = await connectDB({ uri: TEST_DB });
    assert.equal(recovered, true);
    assert.equal(isDatabaseConnected(), true);
  });

  it("never opens the production database from a preview deployment", async () => {
    const uri = (name) => `mongodb://127.0.0.1:27099/${name}?serverSelectionTimeoutMS=50`;
    const messages = [];
    const { error } = console;
    console.error = (...args) => messages.push(args.join(" "));
    try {
      process.env.VERCEL_ENV = "preview";
      assert.equal(await connectDB({ uri: uri("shopwise-prod") }), false);
      assert.match(messages.join(), /production database/);
      assert.equal(isDatabaseConnected(), true, "the open connection is left alone");
      assert.equal(await connectDB({ uri: TEST_DB }), true, "another database is allowed");
    } finally {
      console.error = error;
      delete process.env.VERCEL_ENV;
    }
  });

  it("shows only finished products on deployed sites without a database", () => {
    const count = (env) => {
      const script = 'import("./controllers/productController.js").then((m) => { console.log(m.demoProducts.length); process.exit(0); })';
      const run = spawnSync(process.execPath, ["-e", script], { cwd: fileURLToPath(new URL("..", import.meta.url)), env: { ...process.env, VERCEL_ENV: "", ...env }, encoding: "utf8" });
      return Number(run.stdout.trim().split("\n").pop());
    };
    const finished = CATALOG.filter((item) => isComplete(item)).length;
    assert.equal(count({ VERCEL_ENV: "preview", NODE_ENV: "production" }), finished);
    assert.equal(count({ VERCEL_ENV: "production", NODE_ENV: "production" }), finished);
    assert.equal(count({ NODE_ENV: "development" }), CATALOG.length);
  });

  it("routes /api/health and unknown /api/* as JSON via Vercel handler without serving SPA HTML", async () => {
    process.env.VERCEL = "1";
    const server = await startServer((req, res) => vercelHandler(req, res));
    try {
      const { port } = server.address();
      const healthRes = await fetch(`http://127.0.0.1:${port}/api/health`);
      assert.equal(healthRes.status, 200);
      const health = await healthRes.json();
      assert.equal(health.ok, true);
      assert.equal(health.database, "connected");

      const notFoundRes = await fetch(`http://127.0.0.1:${port}/api/does-not-exist`);
      assert.equal(notFoundRes.status, 404);
      assert.match(notFoundRes.headers.get("content-type") || "", /application\/json/i);
      const body = await notFoundRes.json();
      assert.match(body.message, /Route not found/i);
    } finally {
      delete process.env.VERCEL;
      await closeServer(server);
    }
  });

  it("expires razorpay_test reservations once under concurrent sweepers while preserving COD orders", async () => {
    const expiredTestOrder = await Order.create({
      user: user._id,
      items: [{ product: product._id.toString(), name: product.name, quantity: 2, price: product.price }],
      subtotal: 3998,
      total: 3998,
      paymentAmount: 399800,
      paymentMethod: "razorpay_test",
      paymentStatus: "pending",
      status: "pending",
      reservationExpiresAt: new Date(Date.now() - 60_000),
      shippingAddress: { name: "Test", line1: "123 St", city: "Mumbai", postalCode: "400001", country: "India" }
    });

    const codOrder = await Order.create({
      user: user._id,
      items: [{ product: product._id.toString(), name: product.name, quantity: 1, price: product.price }],
      subtotal: 1999,
      total: 1999,
      paymentAmount: 199900,
      paymentMethod: "cod",
      paymentStatus: "unpaid",
      status: "pending",
      shippingAddress: { name: "Test", line1: "123 St", city: "Mumbai", postalCode: "400001", country: "India" }
    });

    const [a, b, c] = await Promise.all([
      releaseExpiredOrders({ limit: 20 }),
      releaseExpiredOrders({ limit: 20 }),
      releaseExpiredOrders({ limit: 20 })
    ]);
    assert.equal(a.released + b.released + c.released, 1);

    const updatedExpired = await Order.findById(expiredTestOrder._id).lean();
    assert.equal(updatedExpired.status, "cancelled");
    assert.equal(updatedExpired.reservationExpiresAt, undefined);

    const updatedCod = await Order.findById(codOrder._id).lean();
    assert.equal(updatedCod.status, "pending");

    const updatedProduct = await Product.findById(product._id).lean();
    assert.equal(updatedProduct.stock, 7); // 5 + 2 restored exactly once
    assert.equal(updatedProduct.soldCount, 0);

    // Throttled helper skips rapid repeat calls.
    resetReconcileThrottle();
    const first = await reconcileExpiredOrdersIfDue({ minIntervalMs: 60_000 });
    const second = await reconcileExpiredOrdersIfDue({ minIntervalMs: 60_000 });
    assert.equal(Boolean(first.skipped), false);
    assert.equal(second.skipped, true);
  });

  it("protects /api/internal/maintenance/sweep with fail-closed CRON_SECRET", async () => {
    delete process.env.CRON_SECRET;
    const app = createApp({ rateLimitPrefix: "cron-test" });
    const server = await startServer(app);
    try {
      const { port } = server.address();
      const base = `http://127.0.0.1:${port}/api/internal/maintenance/sweep`;

      const disabledRes = await fetch(base);
      assert.equal(disabledRes.status, 503);

      process.env.CRON_SECRET = "super-secret-cron-token-for-tests";
      const missingAuth = await fetch(base);
      assert.equal(missingAuth.status, 401);

      const wrongAuth = await fetch(base, { headers: { Authorization: "Bearer wrong-token" } });
      assert.equal(wrongAuth.status, 401);

      const okRes = await fetch(base, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
      assert.equal(okRes.status, 200);
      assert.equal(okRes.headers.get("cache-control"), "no-store");
      const data = await okRes.json();
      assert.equal(data.ok, true);
      assert.equal(typeof data.releasedOrders, "number");
      assert.equal(typeof data.processedNotifications, "number");
    } finally {
      delete process.env.CRON_SECRET;
      await closeServer(server);
    }
  });

  it("enforces shared MongoDB-backed rate limits across separate Express instances", async () => {
    const sharedPrefix = `shared-rl-${Date.now()}`;
    const appA = createApp({ rateLimitPrefix: sharedPrefix, rateLimitOverrides: { auth: 2, api: 100 } });
    const appB = createApp({ rateLimitPrefix: sharedPrefix, rateLimitOverrides: { auth: 2, api: 100 } });
    const serverA = await startServer(appA);
    const serverB = await startServer(appB);

    try {
      const portA = serverA.address().port;
      const portB = serverB.address().port;
      const send = (port) =>
        fetch(`http://127.0.0.1:${port}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "rl@example.com", password: "wrongpassword" })
        });

      const r1 = await send(portA);
      const r2 = await send(portB);
      const r3 = await send(portA);
      assert.equal(r1.status, 401);
      assert.equal(r2.status, 401);
      assert.equal(r3.status, 429);

      const counter = await RateLimitCounter.findOne({ key: new RegExp(`^${sharedPrefix}:auth:`) }).lean();
      assert.ok(counter);
      assert.ok(counter.count >= 3);
      assert.ok(counter.expiresAt instanceof Date);
    } finally {
      await Promise.all([closeServer(serverA), closeServer(serverB)]);
    }
  });

  it("generates an in-memory PDF summary suitable for serverless execution", async () => {
    const order = await Order.create({
      user: user._id,
      items: [{ product: product._id.toString(), name: product.name, quantity: 1, price: 1999 }],
      subtotal: 1999,
      total: 1999,
      paymentAmount: 199900,
      paymentMethod: "cod",
      paymentStatus: "unpaid",
      status: "pending",
      shippingAddress: { name: "QA Buyer", line1: "10 MG Road", city: "Mumbai", postalCode: "400001", country: "India" }
    });
    const pdf = await buildOrderPdfBuffer(order.toObject());
    assert.ok(Buffer.isBuffer(pdf));
    assert.ok(pdf.length > 500);
    assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-");
  });

  it("validates environment config cleanly under VERCEL=1", () => {
    process.env.VERCEL = "1";
    try {
      const cfg = validateEnv();
      assert.equal(cfg.paymentMode, "disabled");
    } finally {
      delete process.env.VERCEL;
    }
  });
});
