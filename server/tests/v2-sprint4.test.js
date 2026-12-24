import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import { createApp } from "../app.js";
import { getPaymentMode, validateEnv } from "../config/env.js";
import Notification from "../models/Notification.js";
import Order from "../models/Order.js";
import PasswordResetToken from "../models/PasswordResetToken.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import { getOverviewAnalytics } from "../services/analyticsService.js";
import {
  deleteStoredImage,
  getImageStorageMode,
  parseImageDimensions,
  saveProductImage
} from "../services/imageStorageService.js";
import { deliverNotification, processPendingNotifications } from "../services/notificationService.js";

const BASE_MONGO_URI = (process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017").replace(/\/$/, "");
const TEST_DB = `${BASE_MONGO_URI}/shopwise_s4_test_${Date.now()}`;

describe("Shopwise+ v2 Sprint 4 — Security, Integrations, Migration & PWA Guards", () => {
  let server;
  let baseUrl;
  let savedEnv;

  before(async () => {
    savedEnv = { ...process.env };
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
    process.env.MONGO_URI = TEST_DB;
    process.env.PAYMENT_MODE = "mock";
    process.env.EMAIL_MODE = "preview";
    process.env.IMAGE_STORAGE_MODE = "local";
    process.env.CLIENT_URL = "http://localhost:5173";

    await mongoose.connect(TEST_DB, { serverSelectionTimeoutMS: 5000 });
    await mongoose.connection.syncIndexes();

    const app = createApp({
      rateLimitOverrides: { api: 1000, auth: 200, orders: 200, payments: 200, passwordReset: 200 }
    });
    server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  });

  after(async () => {
    Object.assign(process.env, savedEnv);
    if (server) await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.db.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it("enforces PAYMENT_MODE=test rejecting rzp_live_* even if ALLOW_LIVE_PAYMENTS=true", () => {
    const prevMode = process.env.PAYMENT_MODE;
    const prevKey = process.env.RAZORPAY_KEY_ID;
    const prevAllow = process.env.ALLOW_LIVE_PAYMENTS;
    try {
      process.env.PAYMENT_MODE = "test";
      process.env.RAZORPAY_KEY_ID = "rzp_live_blocked123";
      process.env.ALLOW_LIVE_PAYMENTS = "true";
      assert.throws(() => getPaymentMode(), /rejects live Razorpay keys/i);

      process.env.RAZORPAY_KEY_ID = "rzp_test_allowed123";
      assert.equal(getPaymentMode(), "test");

      process.env.NODE_ENV = "production";
      assert.equal(getImageStorageMode(), "disabled");
      assert.doesNotThrow(() => validateEnv());
    } finally {
      process.env.NODE_ENV = "test";
      process.env.PAYMENT_MODE = prevMode;
      if (prevKey === undefined) delete process.env.RAZORPAY_KEY_ID;
      else process.env.RAZORPAY_KEY_ID = prevKey;
      if (prevAllow === undefined) delete process.env.ALLOW_LIVE_PAYMENTS;
      else process.env.ALLOW_LIVE_PAYMENTS = prevAllow;
    }
  });

  it("keeps razorpay_test orders strictly separated from captured live revenue", async () => {
    const user = await User.create({
      name: "Sandbox Buyer",
      email: "sandbox@test.local",
      password: "hashed-placeholder-value",
      role: "user"
    });
    const addr = { name: "Sandbox", line1: "1 Test Way", city: "Mumbai", state: "MH", postalCode: "400001" };
    await Order.insertMany([
      {
        user: user._id,
        items: [{ product: "p1", name: "Item", quantity: 1, price: 1000 }],
        total: 1000,
        paymentAmount: 100000,
        status: "paid",
        paymentMethod: "razorpay_test",
        paymentStatus: "paid",
        shippingAddress: addr
      },
      {
        user: user._id,
        items: [{ product: "p1", name: "Item", quantity: 1, price: 2000 }],
        total: 2000,
        paymentAmount: 200000,
        status: "paid",
        paymentMethod: "razorpay",
        paymentStatus: "paid",
        shippingAddress: addr
      }
    ]);

    const start = new Date(Date.now() - 86400_000);
    const end = new Date(Date.now() + 86400_000);
    const ov = await getOverviewAnalytics(start, end);
    assert.equal(ov.financials.capturedOnlineRevenuePaise, 200000);
    assert.equal(ov.financials.razorpayTestValuePaise, 100000);
  });

  it("invalidates existing JWTs immediately after password reset", async () => {
    const reg = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Reset User", email: "reset-jwt@test.local", password: "OldPassword1!" })
    });
    const { user, token: oldToken } = await reg.json();

    // Confirm old token works before reset
    const beforeMe = await fetch(`${baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${oldToken}` } });
    assert.equal(beforeMe.status, 200);

    // Wait 1100ms so passwordChangedAt strictly exceeds token iat (seconds precision)
    await new Promise((r) => setTimeout(r, 1100));

    const rawTok = crypto.randomBytes(32).toString("hex");
    await PasswordResetToken.create({
      user: user.id,
      tokenHash: crypto.createHash("sha256").update(rawTok).digest("hex"),
      expiresAt: new Date(Date.now() + 60_000)
    });

    const resetRes = await fetch(`${baseUrl}/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: rawTok, password: "NewPassword2!" })
    });
    assert.equal(resetRes.status, 200);

    const afterMe = await fetch(`${baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${oldToken}` } });
    assert.equal(afterMe.status, 401);
  });

  it("atomically claims notifications and recovers stale processing entries", async () => {
    const notif = await Notification.create({
      type: "welcome",
      recipient: "atomic@test.local",
      subject: "Welcome",
      status: "pending",
      mode: "preview",
      attempts: 0,
      maxAttempts: 3,
      idempotencyKey: `atomic:${Date.now()}`
    });

    // Two concurrent workers race to claim the same notification
    await Promise.all([deliverNotification(notif._id), deliverNotification(notif._id)]);
    const after = await Notification.findById(notif._id);
    assert.equal(after.attempts, 1);
    assert.equal(after.status, "preview");

    // Stale "processing" recovery
    const stale = await Notification.create({
      type: "welcome",
      recipient: "stale@test.local",
      subject: "Stale",
      status: "processing",
      mode: "preview",
      attempts: 1,
      maxAttempts: 3,
      lastAttemptAt: new Date(Date.now() - 10 * 60 * 1000)
    });
    await processPendingNotifications();
    const recovered = await Notification.findById(stale._id);
    assert.equal(recovered.status, "preview");
    assert.equal(recovered.attempts, 2);
  });

  it("rejects excessive image dimensions and unsafe Cloudinary asset deletion", async () => {
    // Craft PNG with valid signature + IHDR claiming 9000x9000 pixels (decompression bomb guard)
    const bombPng = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bombPng, 0);
    bombPng.writeUInt32BE(13, 8);
    bombPng.write("IHDR", 12, "ascii");
    bombPng.writeUInt32BE(9000, 16);
    bombPng.writeUInt32BE(9000, 20);
    assert.deepEqual(parseImageDimensions(bombPng, "png"), { width: 9000, height: 9000 });
    await assert.rejects(() => saveProductImage(bombPng), /dimensions exceed/i);

    // Unsafe Cloudinary public_id outside namespace must NOT trigger delete
    const unsafe = await deleteStoredImage("cloudinary:other-app/important-banner");
    assert.equal(unsafe.deleted, false);
  });

  it("validates v1.0.0 -> v2.0 schema compatibility (missing additive fields)", async () => {
    // Insert a legacy v1-shaped product directly bypassing Mongoose defaults
    const inserted = await mongoose.connection.db.collection("products").insertOne({
      name: "Legacy v1 Product",
      category: "Home",
      price: 799,
      stock: 5
    });
    const loaded = await Product.findById(inserted.insertedId);
    assert.equal(loaded.name, "Legacy v1 Product");
    assert.equal(loaded.viewCount, 0);
    assert.equal(loaded.soldCount, 0);
    assert.equal(loaded.ratingAverage, 0);
    assert.equal(loaded.ratingCount, 0);
    assert.deepEqual(loaded.images, []);
  });

  it("verifies PWA manifest and service worker security exclusions", () => {
    const manifestPath = path.resolve(process.cwd(), "..", "client", "public", "manifest.webmanifest");
    const swPath = path.resolve(process.cwd(), "..", "client", "public", "sw.js");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const sw = fs.readFileSync(swPath, "utf8");

    assert.equal(manifest.name, "Shopwise+");
    assert.equal(manifest.display, "standalone");
    assert.ok(manifest.icons.some((i) => i.sizes === "192x192"));
    assert.ok(manifest.icons.some((i) => i.sizes === "512x512"));
    assert.ok(manifest.icons.some((i) => i.purpose === "maskable"));

    // Confirm sensitive paths are strictly excluded from caching
    assert.match(sw, /\/api\//);
    assert.match(sw, /\/admin/);
    assert.match(sw, /\/orders/);
    assert.match(sw, /\/reset-password/);
    assert.match(sw, /\/checkout/);
    assert.match(sw, /request\.method !== "GET"/);
    assert.match(sw, /token=/);
  });
});
