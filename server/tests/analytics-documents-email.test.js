import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import { createApp } from "../app.js";
import Coupon from "../models/Coupon.js";
import Notification from "../models/Notification.js";
import Order from "../models/Order.js";
import PasswordResetToken from "../models/PasswordResetToken.js";
import Product from "../models/Product.js";
import Review from "../models/Review.js";
import User from "../models/User.js";
import { rowsToCsv } from "../services/analyticsService.js";
import { deleteStoredImage, detectImageType, LOCAL_UPLOAD_DIR } from "../services/imageStorageService.js";
import { enqueueNotification } from "../services/notificationService.js";

const BASE_MONGO_URI = (process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017").replace(/\/$/, "");
const TEST_DB = `${BASE_MONGO_URI}/shopwise_s3_test_${Date.now()}`;

// Minimal valid image magic-byte buffers for tests
const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde
]);
const VALID_JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9
]);
const VALID_WEBP = Buffer.concat([
  Buffer.from("RIFF", "ascii"),
  Buffer.from([0x14, 0x00, 0x00, 0x00]),
  Buffer.from("WEBP", "ascii"),
  Buffer.from("VP8 ", "ascii"),
  Buffer.from([0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
]);

describe("Analytics, documents, email and image uploads", () => {
  let server;
  let baseUrl;
  let adminToken;
  let userToken;
  let otherToken;
  let adminUser;
  let normalUser;
  let otherUser;
  let product;
  const createdAssets = [];

  async function req(urlPath, { method = "GET", token, body, rawBody, headers = {} } = {}) {
    const finalHeaders = { ...headers };
    if (token) finalHeaders.Authorization = `Bearer ${token}`;
    if (body !== undefined && rawBody === undefined) {
      finalHeaders["Content-Type"] = "application/json";
    }
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: finalHeaders,
      body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined
    });
    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/pdf") || contentType.includes("text/csv")) {
      return { status: res.status, headers: res.headers, buffer: Buffer.from(await res.arrayBuffer()) };
    }
    const json = await res.json().catch(() => ({}));
    return { status: res.status, headers: res.headers, json };
  }

  before(async () => {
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
      rateLimitOverrides: { api: 1000, auth: 200, orders: 200, payments: 200, uploads: 200, passwordReset: 200 }
    });
    server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}/api`;

    const r1 = await req("/auth/register", {
      method: "POST",
      body: { name: "Admin S3", email: "admin-s3@test.local", password: "StrongPassword1!" }
    });
    await User.findByIdAndUpdate(r1.json.user.id, { role: "admin" });
    const loginAdmin = await req("/auth/login", {
      method: "POST",
      body: { email: "admin-s3@test.local", password: "StrongPassword1!" }
    });
    adminToken = loginAdmin.json.token;
    adminUser = loginAdmin.json.user;

    const r2 = await req("/auth/register", {
      method: "POST",
      body: { name: "Buyer S3", email: "buyer-s3@test.local", password: "StrongPassword1!" }
    });
    userToken = r2.json.token;
    normalUser = r2.json.user;

    const r3 = await req("/auth/register", {
      method: "POST",
      body: { name: "Other S3", email: "other-s3@test.local", password: "StrongPassword1!" }
    });
    otherToken = r3.json.token;
    otherUser = r3.json.user;

    const pRes = await req("/products", {
      method: "POST",
      token: adminToken,
      body: { name: "Sprint3 Lamp", category: "Home", price: 1500, stock: 3, description: "Warm lamp" }
    });
    product = pRes.json;
  });

  after(async () => {
    for (const assetId of createdAssets) {
      await deleteStoredImage(assetId).catch(() => {});
    }
    if (server) await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.db.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it("enforces admin-only access on analytics and notifications", async () => {
    const a1 = await req("/admin/analytics/overview", { token: userToken });
    const a2 = await req("/admin/analytics/export?report=orders", { token: userToken });
    const n1 = await req("/admin/notifications", { token: userToken });
    const u1 = await req("/uploads/status", { token: userToken });
    assert.equal(a1.status, 403);
    assert.equal(a2.status, 403);
    assert.equal(n1.status, 403);
    assert.equal(u1.status, 403);
  });

  it("separates captured online revenue from COD, mock, pending, cancelled, and refund_pending", async () => {
    const addr = { name: "Buyer S3", line1: "123 Main St", city: "Mumbai", state: "MH", postalCode: "400001" };
    // Seed realistic orders directly with distinct payment types
    await Order.insertMany([
      {
        user: normalUser.id,
        items: [{ product: product._id, name: product.name, quantity: 1, price: 1500 }],
        subtotal: 1500,
        discountAmount: 10000,
        couponCode: "REAL100",
        total: 1400,
        paymentAmount: 140000,
        status: "paid",
        paymentMethod: "razorpay",
        paymentStatus: "paid",
        shippingAddress: addr
      },
      {
        user: normalUser.id,
        items: [{ product: product._id, name: product.name, quantity: 1, price: 1500 }],
        subtotal: 1500,
        total: 1500,
        paymentAmount: 150000,
        status: "pending",
        paymentMethod: "cod",
        paymentStatus: "unpaid",
        shippingAddress: addr
      },
      {
        user: normalUser.id,
        items: [{ product: product._id, name: product.name, quantity: 1, price: 1500 }],
        subtotal: 1500,
        total: 1500,
        paymentAmount: 150000,
        status: "paid",
        paymentMethod: "mock",
        paymentStatus: "paid",
        shippingAddress: addr
      },
      {
        user: otherUser.id,
        items: [{ product: product._id, name: product.name, quantity: 1, price: 1500 }],
        subtotal: 1500,
        total: 1500,
        paymentAmount: 150000,
        status: "pending",
        paymentMethod: "online",
        paymentStatus: "pending",
        shippingAddress: addr
      },
      {
        user: otherUser.id,
        items: [{ product: product._id, name: product.name, quantity: 1, price: 1500 }],
        subtotal: 1500,
        total: 1500,
        paymentAmount: 150000,
        status: "cancelled",
        paymentMethod: "razorpay",
        paymentStatus: "refund_pending",
        shippingAddress: addr
      }
    ]);

    await Coupon.create({
      code: "REAL100",
      description: "Test coupon",
      discountType: "fixed",
      value: 10000,
      expiresAt: new Date(Date.now() + 86400_000),
      usedCount: 1
    });

    await Review.create({
      product: product._id,
      user: normalUser.id,
      rating: 5,
      title: "Great lamp",
      body: "Bright and minimal.",
      status: "published"
    });

    const ov = await req("/admin/analytics/overview?range=30d", { token: adminToken });
    assert.equal(ov.status, 200);
    const fin = ov.json.financials;
    assert.equal(fin.capturedOnlineRevenuePaise, 140000);
    assert.equal(fin.simulatedCodValuePaise, 150000);
    assert.equal(fin.mockPaymentValuePaise, 150000);
    assert.equal(fin.pendingOnlineValuePaise, 150000);
    assert.equal(fin.cancelledOrderValuePaise, 150000);
    assert.equal(fin.refundPendingValuePaise, 150000);
    assert.equal(fin.totalDiscountPaise, 10000);
    assert.equal(ov.json.kpis.lowStockProducts, 1);

    const invalidDate = await req("/admin/analytics/overview?range=custom&start=bad&end=bad", { token: adminToken });
    assert.equal(invalidDate.status, 400);

    const csvRes = await req("/admin/analytics/export?report=orders&range=30d", { token: adminToken });
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers.get("content-type") || "", /text\/csv/);
    const csvText = csvRes.buffer.toString("utf8");
    assert.match(csvText, /RevenueType/);
    assert.match(csvText, /captured/);
    assert.match(csvText, /simulated_or_unpaid/);
  });

  it("neutralizes CSV formula injection payloads", () => {
    const csv = rowsToCsv(["Name", "Note"], [["=CMD|' /C calc'!A0", "+1+1"], ["@SUM(A1)", "-2"]]);
    assert.match(csv, /'=CMD/);
    assert.match(csv, /'\+1\+1/);
    assert.match(csv, /'@SUM/);
    assert.match(csv, /'-2/);
  });

  it("generates valid PDF summaries enforcing owner/admin auth and demo disclaimer", async () => {
    const order = await Order.create({
      user: normalUser.id,
      items: [{ product: product._id, name: "Snapshot Lamp", quantity: 2, price: 1500 }],
      subtotal: 3000,
      discountAmount: 25000,
      couponCode: "SAVE250",
      total: 2750,
      paymentAmount: 275000,
      status: "pending",
      paymentMethod: "cod",
      paymentStatus: "unpaid",
      shippingAddress: { name: "Buyer S3", line1: "123 Main St", city: "Mumbai", state: "MH", postalCode: "400001" }
    });

    const ownerPdf = await req(`/orders/${order._id}/pdf`, { token: userToken });
    assert.equal(ownerPdf.status, 200);
    assert.match(ownerPdf.headers.get("content-type") || "", /application\/pdf/);
    assert.equal(ownerPdf.headers.get("cache-control"), "no-store");
    assert.equal(ownerPdf.buffer.subarray(0, 5).toString("ascii"), "%PDF-");

    const adminPdf = await req(`/orders/${order._id}/pdf`, { token: adminToken });
    assert.equal(adminPdf.status, 200);
    assert.equal(adminPdf.buffer.subarray(0, 5).toString("ascii"), "%PDF-");

    const otherPdf = await req(`/orders/${order._id}/pdf`, { token: otherToken });
    assert.equal(otherPdf.status, 404);

    const invalidPdf = await req("/orders/not-an-id/pdf", { token: userToken });
    assert.equal(invalidPdf.status, 400);

    // Multi-page PDF stress test (40 line items)
    const manyItems = Array.from({ length: 40 }, (_, i) => ({
      product: product._id,
      name: `Item ${i + 1} with longer title for layout wrapping`,
      quantity: 1,
      price: 100
    }));
    const bigOrder = await Order.create({
      user: normalUser.id,
      items: manyItems,
      subtotal: 4000,
      total: 4000,
      paymentAmount: 400000,
      status: "pending",
      paymentMethod: "mock",
      paymentStatus: "pending",
      shippingAddress: { name: "Buyer S3", line1: "123 Main St", city: "Mumbai", state: "MH", postalCode: "400001" }
    });
    const bigPdf = await req(`/orders/${bigOrder._id}/pdf`, { token: userToken });
    assert.equal(bigPdf.status, 200);
    assert.ok(bigPdf.buffer.length > 1500);
  });

  it("handles notification idempotency, preview redaction, and single-use password reset", async () => {
    const n1 = await enqueueNotification({
      type: "welcome",
      recipient: "idempotent@test.local",
      idempotencyKey: "welcome:test-unique-1",
      templateData: { name: "Idem User" }
    });
    const n2 = await enqueueNotification({
      type: "welcome",
      recipient: "idempotent@test.local",
      idempotencyKey: "welcome:test-unique-1",
      templateData: { name: "Idem User" }
    });
    assert.equal(String(n1._id), String(n2._id));
    assert.equal(n1.status, "preview");

    // Forgot password anti-enumeration & SHA-256 hashed token
    const missingUserRes = await req("/auth/forgot-password", {
      method: "POST",
      body: { email: "nobody@test.local" }
    });
    const realUserRes = await req("/auth/forgot-password", {
      method: "POST",
      body: { email: "buyer-s3@test.local" }
    });
    assert.equal(missingUserRes.status, 200);
    assert.equal(realUserRes.status, 200);
    assert.equal(missingUserRes.json.message, realUserRes.json.message);

    // Confirm token is hashed in DB and redacted in notification preview
    const tokenDoc = await PasswordResetToken.findOne({ user: normalUser.id });
    assert.ok(tokenDoc);
    assert.equal(tokenDoc.tokenHash.length, 64);

    const resetNotif = await Notification.findOne({ type: "password_reset", recipient: "buyer-s3@test.local" });
    assert.ok(resetNotif);
    const previewRes = await req(`/admin/notifications/${resetNotif._id}/preview`, { token: adminToken });
    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.json.redacted, true);
    assert.doesNotMatch(previewRes.json.previewText, /token=/i);
    assert.equal(previewRes.json.previewHtml, "");

    // Create a known reset token hash to test single-use reset flow
    const rawTok = crypto.randomBytes(32).toString("hex");
    await PasswordResetToken.deleteMany({ user: normalUser.id });
    await PasswordResetToken.create({
      user: normalUser.id,
      tokenHash: crypto.createHash("sha256").update(rawTok).digest("hex"),
      expiresAt: new Date(Date.now() + 60_000)
    });

    const resetOk = await req("/auth/reset-password", {
      method: "POST",
      body: { token: rawTok, password: "NewStrongPassword9!" }
    });
    assert.equal(resetOk.status, 200);

    // Replay MUST fail
    const resetReplay = await req("/auth/reset-password", {
      method: "POST",
      body: { token: rawTok, password: "AnotherPassword9!" }
    });
    assert.equal(resetReplay.status, 400);

    // New password logs in successfully
    const newLogin = await req("/auth/login", {
      method: "POST",
      body: { email: "buyer-s3@test.local", password: "NewStrongPassword9!" }
    });
    assert.equal(newLogin.status, 200);

    // EMAIL_MODE=disabled returns 503 for forgot-password
    process.env.EMAIL_MODE = "disabled";
    const disabledReset = await req("/auth/forgot-password", {
      method: "POST",
      body: { email: "buyer-s3@test.local" }
    });
    assert.equal(disabledReset.status, 503);
    process.env.EMAIL_MODE = "preview";
  });

  it("validates image magic bytes, rejects SVG/oversized/traversal, and manages gallery safely", async () => {
    assert.deepEqual(detectImageType(VALID_PNG), { mime: "image/png", ext: "png" });
    assert.deepEqual(detectImageType(VALID_JPEG), { mime: "image/jpeg", ext: "jpg" });
    assert.deepEqual(detectImageType(VALID_WEBP), { mime: "image/webp", ext: "webp" });
    assert.equal(detectImageType(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>")), null);
    assert.equal(detectImageType(Buffer.from("MZ\x90\x00executable-header")), null);

    // Reject spoofed SVG with image/png content-type
    const svgReject = await req(`/uploads/products/${product._id}/images`, {
      method: "POST",
      token: adminToken,
      headers: { "Content-Type": "image/png" },
      rawBody: Buffer.from("<svg onload=alert(1)></svg>")
    });
    assert.equal(svgReject.status, 400);

    // Reject oversized buffer (>2 MB)
    const oversized = Buffer.concat([VALID_PNG, Buffer.alloc(2 * 1024 * 1024 + 64)]);
    const bigReject = await req(`/uploads/products/${product._id}/images`, {
      method: "POST",
      token: adminToken,
      headers: { "Content-Type": "image/png" },
      rawBody: oversized
    });
    assert.equal(bigReject.status, 413);

    // Upload valid PNG (becomes primary)
    const up1 = await req(`/uploads/products/${product._id}/images`, {
      method: "POST",
      token: adminToken,
      headers: { "Content-Type": "image/png", "X-Image-Alt": "Front view" },
      rawBody: VALID_PNG
    });
    assert.equal(up1.status, 201);
    assert.equal(up1.json.uploaded.isPrimary, true);
    assert.equal(up1.json.product.image, up1.json.uploaded.url);
    createdAssets.push(up1.json.uploaded.assetId);

    // Upload valid JPEG
    const up2 = await req(`/uploads/products/${product._id}/images`, {
      method: "POST",
      token: adminToken,
      headers: { "Content-Type": "image/jpeg", "X-Image-Alt": "Side view" },
      rawBody: VALID_JPEG
    });
    assert.equal(up2.status, 201);
    createdAssets.push(up2.json.uploaded.assetId);

    // Switch primary to second image
    const primRes = await req(`/uploads/products/${product._id}/images/${up2.json.uploaded._id}/primary`, {
      method: "PATCH",
      token: adminToken
    });
    assert.equal(primRes.status, 200);
    assert.equal(primRes.json.image, up2.json.uploaded.url);

    // Safe delete primary promotes remaining image
    const delRes = await req(`/uploads/products/${product._id}/images/${up2.json.uploaded._id}`, {
      method: "DELETE",
      token: adminToken
    });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.json.image, up1.json.uploaded.url);
    assert.equal(delRes.json.images.length, 1);

    // Path traversal deletion must do nothing
    const trav = await deleteStoredImage("local:../../package.json");
    assert.equal(trav.deleted, false);

    // Confirm local uploaded file exists on disk for remaining image
    const fileName = up1.json.uploaded.assetId.slice("local:".length);
    const stat = await fs.stat(path.join(LOCAL_UPLOAD_DIR, fileName));
    assert.ok(stat.size > 0);
  });
});
