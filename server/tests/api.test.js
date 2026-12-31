import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, describe, it } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createApp } from "../app.js";
import { getPaymentMode, validateEnv } from "../config/env.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import { releaseExpiredOrders } from "../services/reservationService.js";

const TEST_SECRET = crypto.randomBytes(32).toString("hex");
const TEST_WEBHOOK_SECRET = crypto.randomBytes(24).toString("hex");
const BASE_MONGO_URI = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017";
const TEST_DB_NAME = `shopwise_test_${Date.now()}`;
const TEST_MONGO_URI = `${BASE_MONGO_URI}/${TEST_DB_NAME}`;

let server;
let baseUrl;
let userToken;
let userId;
let otherUserToken;
let adminToken;
let adminId;
let sampleProduct;

async function api(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.rawBody ? {} : { "Content-Type": "application/json" }),
      ...options.headers
    }
  });
  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }
  return { status: response.status, headers: response.headers, data };
}

before(async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = TEST_SECRET;
  process.env.MONGO_URI = TEST_MONGO_URI;
  process.env.PAYMENT_MODE = "mock";
  process.env.CLIENT_URL = "http://localhost:5173";
  delete process.env.OPENAI_API_KEY;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;

  await mongoose.connect(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.syncIndexes();

  const app = createApp({
    rateLimitOverrides: { api: 1000, auth: 100, payments: 100, webhook: 100, ai: 100, orders: 100 }
  });
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
});

describe("Environment validation & payment mode configuration", () => {
  it("rejects unsupported PAYMENT_MODE values", () => {
    const prev = process.env.PAYMENT_MODE;
    process.env.PAYMENT_MODE = "razorpay";
    assert.throws(() => getPaymentMode(), /Unsupported PAYMENT_MODE/);
    process.env.PAYMENT_MODE = prev;
  });

  it("rejects PAYMENT_MODE=mock in production", () => {
    const prevEnv = process.env.NODE_ENV;
    const prevMode = process.env.PAYMENT_MODE;
    process.env.NODE_ENV = "production";
    process.env.PAYMENT_MODE = "mock";
    assert.throws(() => getPaymentMode(), /not permitted when NODE_ENV="production"/);
    assert.throws(() => validateEnv(), /Environment validation failed/);
    process.env.NODE_ENV = prevEnv;
    process.env.PAYMENT_MODE = prevMode;
  });

  it("allows PAYMENT_MODE=disabled in production and returns 503 on payment endpoints", async () => {
    const prevEnv = process.env.NODE_ENV;
    const prevMode = process.env.PAYMENT_MODE;
    process.env.NODE_ENV = "production";
    process.env.PAYMENT_MODE = "disabled";
    assert.equal(getPaymentMode(), "disabled");
    const payRes = await api("/api/payments/create-order", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken || jwt.sign({ id: new mongoose.Types.ObjectId().toString(), role: "user" }, TEST_SECRET)}` },
      body: JSON.stringify({ orderId: new mongoose.Types.ObjectId().toString() })
    });
    assert.equal(payRes.status, 503);
    assert.match(payRes.data.message, /disabled/i);

    const verifyRes = await api("/api/payments/verify", {
      method: "POST",
      headers: { Authorization: `Bearer ${jwt.sign({ id: new mongoose.Types.ObjectId().toString(), role: "user" }, TEST_SECRET)}` },
      body: JSON.stringify({ orderId: new mongoose.Types.ObjectId().toString(), paymentOrderId: "x", paymentId: "y", signature: "z" })
    });
    assert.equal(verifyRes.status, 503);

    const whRes = await api("/api/payments/webhook", {
      method: "POST",
      rawBody: true,
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
    assert.equal(whRes.status, 503);

    process.env.NODE_ENV = prevEnv;
    process.env.PAYMENT_MODE = prevMode;
  });

  it("blocks rzp_live_* keys unless ALLOW_LIVE_PAYMENTS=true", () => {
    const prevMode = process.env.PAYMENT_MODE;
    const prevKey = process.env.RAZORPAY_KEY_ID;
    const prevAllow = process.env.ALLOW_LIVE_PAYMENTS;
    process.env.PAYMENT_MODE = "live";
    process.env.RAZORPAY_KEY_ID = "rzp_live_placeholder";
    delete process.env.ALLOW_LIVE_PAYMENTS;
    assert.throws(() => getPaymentMode(), /ALLOW_LIVE_PAYMENTS/);
    process.env.ALLOW_LIVE_PAYMENTS = "true";
    assert.equal(getPaymentMode(), "live");
    process.env.PAYMENT_MODE = prevMode;
    if (prevKey === undefined) delete process.env.RAZORPAY_KEY_ID; else process.env.RAZORPAY_KEY_ID = prevKey;
    if (prevAllow === undefined) delete process.env.ALLOW_LIVE_PAYMENTS; else process.env.ALLOW_LIVE_PAYMENTS = prevAllow;
  });
});

describe("Health, CSP headers, and malformed input", () => {
  it("reports healthy connected database and sets Razorpay CSP directives", async () => {
    const res = await api("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.data.ok, true);
    assert.equal(res.data.database, "connected");
    const csp = res.headers.get("content-security-policy") || "";
    assert.match(csp, /script-src[^;]*https:\/\/checkout\.razorpay\.com/);
    assert.match(csp, /frame-src[^;]*https:\/\/checkout\.razorpay\.com/);
    assert.match(csp, /connect-src[^;]*https:\/\/api\.razorpay\.com/);
    assert.match(csp, /object-src 'none'/);
  });

  it("returns 400 for malformed JSON bodies", async () => {
    const res = await api("/api/auth/login", {
      method: "POST",
      rawBody: true,
      headers: { "Content-Type": "application/json" },
      body: "{bad-json"
    });
    assert.equal(res.status, 400);
    assert.match(res.data.message, /Malformed JSON/);
  });
});

describe("Authentication and JWT security", () => {
  it("rejects weak password and non-string NoSQL injection payloads", async () => {
    const weak = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: "Weak", email: "weak@example.com", password: "short" })
    });
    assert.equal(weak.status, 400);

    const injected = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: { $ne: "" }, password: { $ne: "" } })
    });
    assert.equal(injected.status, 401);
  });

  it("registers users, blocks duplicates, logs in, and validates JWTs", async () => {
    const reg = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: "Alice", email: "alice@example.com", password: "Password123!" })
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.role, "user");
    assert.equal(reg.data.user.password, undefined);
    userToken = reg.data.token;
    userId = reg.data.user.id;

    const dup = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: "Alice 2", email: "alice@example.com", password: "Password123!" })
    });
    assert.equal(dup.status, 409);

    const regOther = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: "Bob", email: "bob@example.com", password: "Password123!" })
    });
    assert.equal(regOther.status, 201);
    otherUserToken = regOther.data.token;

    const regAdmin = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: "Admin", email: "admin@example.com", password: "Password123!" })
    });
    assert.equal(regAdmin.status, 201);
    adminId = regAdmin.data.user.id;
    await User.findByIdAndUpdate(adminId, { role: "admin" });

    const loginAdmin = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "admin@example.com", password: "Password123!" })
    });
    assert.equal(loginAdmin.status, 200);
    assert.equal(loginAdmin.data.user.role, "admin");
    adminToken = loginAdmin.data.token;

    const expiredToken = jwt.sign({ id: userId, role: "user" }, TEST_SECRET, { expiresIn: "-10s" });
    const expiredRes = await api("/api/auth/me", { headers: { Authorization: `Bearer ${expiredToken}` } });
    assert.equal(expiredRes.status, 401);

    const badRes = await api("/api/auth/me", { headers: { Authorization: "Bearer invalid.token.here" } });
    assert.equal(badRes.status, 401);
  });

  it("blocks normal users from admin routes and revokes demoted admins immediately", async () => {
    const userProdCreate = await api("/api/products", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ name: "Hack", category: "Test", price: 1, stock: 1 })
    });
    assert.equal(userProdCreate.status, 403);

    const userOrdersAdmin = await api("/api/orders/admin", {
      headers: { Authorization: `Bearer ${userToken}` }
    });
    assert.equal(userOrdersAdmin.status, 403);

    // Demote admin in DB while JWT still claims role: "admin"
    await User.findByIdAndUpdate(adminId, { role: "user" });
    const demotedRes = await api("/api/orders/admin", {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(demotedRes.status, 403);
    // Restore admin role for subsequent tests
    await User.findByIdAndUpdate(adminId, { role: "admin" });
  });
});

describe("Product CRUD, validation, and Cart", () => {
  it("allows admin product CRUD while blocking unsafe image URLs and mass assignment", async () => {
    const badImg = await api("/api/products", {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: "Bad Img",
        category: "Test",
        price: 100,
        stock: 5,
        image: "javascript:alert(1)"
      })
    });
    assert.equal(badImg.status, 400);

    const created = await api("/api/products", {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: "Test Sneakers",
        category: "Footwear",
        price: 2500,
        stock: 5,
        description: "Comfy sneakers",
        __v: 99,
        extraSecret: "should-not-persist"
      })
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.extraSecret, undefined);
    sampleProduct = created.data;

    const updated = await api(`/api/products/${sampleProduct._id}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ stock: 6 })
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.stock, 6);
    sampleProduct = updated.data;

    const badId = await api("/api/products/not-an-id", {
      method: "PUT",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ stock: 1 })
    });
    assert.equal(badId.status, 400);
  });

  it("keeps every change when cart requests overlap", async () => {
    const register = await api("/api/auth/register", { method: "POST", body: JSON.stringify({ name: "Quick Taps", email: "quick-taps@example.com", password: "StrongPass123!" }) });
    const headers = { Authorization: `Bearer ${register.data.token}` };
    const [kept, removed] = await Product.create([
      { name: "Overlap A", description: "Overlap test", category: "Test", price: 10, stock: 50 },
      { name: "Overlap B", description: "Overlap test", category: "Test", price: 10, stock: 50 }
    ]);
    const add = (id) => api("/api/cart/items", { method: "POST", headers, body: JSON.stringify({ productId: String(id), quantity: 1 }) });
    for (let round = 0; round < 12; round += 1) {
      // The first round also creates the cart twice at once.
      const added = await Promise.all([add(kept._id), add(removed._id)]);
      assert.deepEqual(added.map((r) => r.status), [201, 201]);
      const [changed, gone] = await Promise.all([
        api(`/api/cart/items/${kept._id}`, { method: "PUT", headers, body: JSON.stringify({ quantity: 3 }) }),
        api(`/api/cart/items/${removed._id}`, { method: "DELETE", headers })
      ]);
      assert.deepEqual([changed.status, gone.status], [200, 200]);
      const { data } = await api("/api/cart", { headers });
      assert.deepEqual(data.items.map((i) => [i.product.name, i.quantity]), [["Overlap A", 3]]);
    }
    await Product.deleteMany({ _id: { $in: [kept._id, removed._id] } });
  });

  it("enforces cart validation and stock limits", async () => {
    const badId = await api("/api/cart/items", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ productId: "bad", quantity: 1 })
    });
    assert.equal(badId.status, 400);

    const addOk = await api("/api/cart/items", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ productId: sampleProduct._id, quantity: 2 })
    });
    assert.equal(addOk.status, 201);

    const overStock = await api("/api/cart/items", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ productId: sampleProduct._id, quantity: 10 })
    });
    assert.equal(overStock.status, 409);
  });
});

describe("Orders, stock consistency, and Payment Security", () => {
  let orderId;
  let paymentOrderId;
  let mockPaymentId;
  let mockSignature;

  it("computes order total server-side and aggregates duplicate items", async () => {
    const res = await api("/api/orders", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({
        paymentMethod: "online",
        items: [
          { product: sampleProduct._id, quantity: 1, price: 1 },
          { product: sampleProduct._id, quantity: 1, price: 1 }
        ],
        shippingAddress: {
          name: "Alice",
          line1: "123 Main St",
          city: "Bengaluru",
          state: "KA",
          postalCode: "560001"
        }
      })
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.total, 5000);
    assert.equal(res.data.paymentAmount, 500000);
    assert.equal(res.data.paymentMethod, "online");
    assert.equal(res.data.paymentStatus, "pending");
    assert.ok(res.data.reservationExpiresAt);
    orderId = res.data._id;

    const refreshedProduct = await Product.findById(sampleProduct._id);
    assert.equal(refreshedProduct.stock, 4);
  });

  it("ignores client-supplied payment amounts and blocks cross-user access", async () => {
    const otherAttempt = await api("/api/payments/create-order", {
      method: "POST",
      headers: { Authorization: `Bearer ${otherUserToken}` },
      body: JSON.stringify({ orderId, amount: 100 })
    });
    assert.equal(otherAttempt.status, 404);

    const payOrder = await api("/api/payments/create-order", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ orderId, amount: 100 })
    });
    assert.equal(payOrder.status, 201);
    assert.equal(payOrder.data.amount, 500000); // 5000 INR in paise, ignoring tampered 100
    assert.equal(payOrder.data.keyId, "mock");
    paymentOrderId = payOrder.data.paymentOrderId;
    mockPaymentId = payOrder.data.mockPaymentId;
    mockSignature = payOrder.data.mockSignature;
  });

  it("rejects invalid signatures, persists valid payment, and handles duplicates idempotently", async () => {
    const badSig = await api("/api/payments/verify", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ orderId, paymentOrderId, paymentId: mockPaymentId, signature: "forged" })
    });
    assert.equal(badSig.status, 400);

    const otherVerify = await api("/api/payments/verify", {
      method: "POST",
      headers: { Authorization: `Bearer ${otherUserToken}` },
      body: JSON.stringify({ orderId, paymentOrderId, paymentId: mockPaymentId, signature: mockSignature })
    });
    assert.equal(otherVerify.status, 404);

    const verified = await api("/api/payments/verify", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ orderId, paymentOrderId, paymentId: mockPaymentId, signature: mockSignature })
    });
    assert.equal(verified.status, 200);
    assert.equal(verified.data.verified, true);
    assert.equal(verified.data.status, "paid");
    assert.equal(verified.data.paymentStatus, "paid");

    const storedOrder = await Order.findById(orderId);
    assert.equal(storedOrder.paymentStatus, "paid");
    assert.equal(storedOrder.razorpayPaymentId, mockPaymentId);
    assert.ok(storedOrder.paidAt);

    // Cart should be cleared after verified payment
    const cartAfter = await api("/api/cart", { headers: { Authorization: `Bearer ${userToken}` } });
    assert.equal(cartAfter.data.items.length, 0);

    // Duplicate verification with same paymentId is idempotent
    const dupVerify = await api("/api/payments/verify", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ orderId, paymentOrderId, paymentId: mockPaymentId, signature: mockSignature })
    });
    assert.equal(dupVerify.status, 200);
    assert.equal(dupVerify.data.alreadyPaid, true);

    // Different paymentId for already-paid order is rejected
    const diffVerify = await api("/api/payments/verify", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ orderId, paymentOrderId, paymentId: "other_pay_id", signature: mockSignature })
    });
    assert.equal(diffVerify.status, 409);
  });

  it("restores stock and sets refund_pending when cancelling a paid order", async () => {
    const cancelRes = await api(`/api/orders/${orderId}/cancel`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${userToken}` }
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.data.status, "cancelled");
    assert.equal(cancelRes.data.paymentStatus, "refund_pending");

    const refreshedProduct = await Product.findById(sampleProduct._id);
    assert.equal(refreshedProduct.stock, 6);

    const repay = await api("/api/payments/create-order", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ orderId })
    });
    assert.equal(repay.status, 409);
  });

  it("verifies webhook HMAC signatures, replay protection, and out-of-order safety", async () => {
    // Missing webhook secret returns 503
    const noSecret = await api("/api/payments/webhook", {
      method: "POST",
      rawBody: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({})
    });
    assert.equal(noSecret.status, 503);

    process.env.RAZORPAY_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;

    const newOrderRes = await api("/api/orders", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({
        paymentMethod: "online",
        items: [{ product: sampleProduct._id, quantity: 1 }],
        shippingAddress: { name: "Alice", line1: "123 Main", city: "BLR", postalCode: "560001" }
      })
    });
    const rzpOrderId = "order_wh_test_1";
    await Order.findByIdAndUpdate(newOrderRes.data._id, {
      razorpayOrderId: rzpOrderId,
      paymentMethod: "razorpay",
      paymentStatus: "pending"
    });

    const capturedBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: { id: "pay_wh_1", order_id: rzpOrderId, amount: 250000, currency: "INR", status: "captured" }
        }
      }
    });

    const badWebhook = await api("/api/payments/webhook", {
      method: "POST",
      rawBody: true,
      headers: { "Content-Type": "application/json", "x-razorpay-signature": "invalid" },
      body: capturedBody
    });
    assert.equal(badWebhook.status, 400);

    const mismatchBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: { id: "pay_wh_bad", order_id: rzpOrderId, amount: 100, currency: "INR", status: "captured" }
        }
      }
    });
    const mismatchSig = crypto.createHmac("sha256", TEST_WEBHOOK_SECRET).update(mismatchBody).digest("hex");
    const mismatchRes = await api("/api/payments/webhook", {
      method: "POST",
      rawBody: true,
      headers: { "Content-Type": "application/json", "x-razorpay-signature": mismatchSig },
      body: mismatchBody
    });
    assert.equal(mismatchRes.status, 400);

    const validSig = crypto.createHmac("sha256", TEST_WEBHOOK_SECRET).update(capturedBody).digest("hex");
    const okWebhook = await api("/api/payments/webhook", {
      method: "POST",
      rawBody: true,
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": validSig,
        "x-razorpay-event-id": "evt_1"
      },
      body: capturedBody
    });
    assert.equal(okWebhook.status, 200);
    assert.equal(okWebhook.data.processed, "payment.captured");

    // Replay same event ID
    const replayWebhook = await api("/api/payments/webhook", {
      method: "POST",
      rawBody: true,
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": validSig,
        "x-razorpay-event-id": "evt_1"
      },
      body: capturedBody
    });
    assert.equal(replayWebhook.status, 200);
    assert.equal(replayWebhook.data.duplicate, true);

    // Out-of-order payment.failed must not downgrade paid order
    const failedBody = JSON.stringify({
      event: "payment.failed",
      payload: { payment: { entity: { id: "pay_wh_1", order_id: rzpOrderId, amount: 250000, currency: "INR" } } }
    });
    const failedSig = crypto.createHmac("sha256", TEST_WEBHOOK_SECRET).update(failedBody).digest("hex");
    await api("/api/payments/webhook", {
      method: "POST",
      rawBody: true,
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": failedSig,
        "x-razorpay-event-id": "evt_2"
      },
      body: failedBody
    });
    const afterFailed = await Order.findById(newOrderRes.data._id);
    assert.equal(afterFailed.status, "paid");
    assert.equal(afterFailed.paymentStatus, "paid");

    delete process.env.RAZORPAY_WEBHOOK_SECRET;
  });

  it("releases expired unpaid order reservations, blocks late verify, and flags late webhooks for refund", async () => {
    const beforeStock = (await Product.findById(sampleProduct._id)).stock;
    const expiredOrderRes = await api("/api/orders", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({
        paymentMethod: "online",
        items: [{ product: sampleProduct._id, quantity: 1 }],
        shippingAddress: { name: "Alice", line1: "123 Main", city: "BLR", postalCode: "560001" }
      })
    });
    assert.equal(expiredOrderRes.status, 201);
    assert.equal((await Product.findById(sampleProduct._id)).stock, beforeStock - 1);

    // Backdate expiry to simulate an abandoned unpaid order
    await Order.findByIdAndUpdate(expiredOrderRes.data._id, {
      reservationExpiresAt: new Date(Date.now() - 60_000),
      razorpayOrderId: "order_exp_test_1",
      paymentMethod: "mock",
      paymentStatus: "pending"
    });

    // Payment attempt against expired order must be rejected
    const latePay = await api("/api/payments/create-order", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ orderId: expiredOrderRes.data._id })
    });
    assert.equal(latePay.status, 409);

    // Sweeper cancels order and releases stock exactly once (even if run twice concurrently)
    const [r1, r2] = await Promise.all([releaseExpiredOrders(), releaseExpiredOrders()]);
    assert.equal(r1.released + r2.released, 1);
    assert.equal((await Product.findById(sampleProduct._id)).stock, beforeStock);

    const cancelledOrder = await Order.findById(expiredOrderRes.data._id);
    assert.equal(cancelledOrder.status, "cancelled");

    // Late webhook capture after expiry/cancellation must mark refund_pending, never reopen
    process.env.RAZORPAY_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;
    const lateBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: { id: "pay_late_exp_1", order_id: "order_exp_test_1", amount: 250000, currency: "INR", status: "captured" }
        }
      }
    });
    const lateSig = crypto.createHmac("sha256", TEST_WEBHOOK_SECRET).update(lateBody).digest("hex");
    const whRes = await api("/api/payments/webhook", {
      method: "POST",
      rawBody: true,
      headers: { "Content-Type": "application/json", "x-razorpay-signature": lateSig, "x-razorpay-event-id": "evt_late_1" },
      body: lateBody
    });
    assert.equal(whRes.status, 200);
    assert.equal(whRes.data.refundPending, true);
    const afterLateWh = await Order.findById(expiredOrderRes.data._id);
    assert.equal(afterLateWh.status, "cancelled");
    assert.equal(afterLateWh.paymentStatus, "refund_pending");
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
  });

  it("keeps COD orders exempt from reservation expiry, blocks online orders when disabled, and prevents double restock", async () => {
    const prevMode = process.env.PAYMENT_MODE;
    process.env.PAYMENT_MODE = "disabled";

    const onlineBlocked = await api("/api/orders", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({
        paymentMethod: "online",
        items: [{ product: sampleProduct._id, quantity: 1 }],
        shippingAddress: { name: "Alice", line1: "123 Main", city: "BLR", postalCode: "560001" }
      })
    });
    assert.equal(onlineBlocked.status, 503);

    const beforeStock = (await Product.findById(sampleProduct._id)).stock;
    const codRes = await api("/api/orders", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({
        paymentMethod: "cod",
        items: [{ product: sampleProduct._id, quantity: 1 }],
        shippingAddress: { name: "Alice", line1: "123 Main", city: "BLR", postalCode: "560001" }
      })
    });
    assert.equal(codRes.status, 201);
    assert.equal(codRes.data.paymentMethod, "cod");
    assert.equal(codRes.data.paymentStatus, "unpaid");
    assert.equal(codRes.data.reservationExpiresAt, undefined);
    assert.equal((await Product.findById(sampleProduct._id)).stock, beforeStock - 1);

    // Even if a COD order somehow had an old expiry date, the online sweeper must ignore it
    await Order.findByIdAndUpdate(codRes.data._id, { reservationExpiresAt: new Date(Date.now() - 60_000) });
    const sweep = await releaseExpiredOrders();
    assert.equal(sweep.released, 0);
    assert.equal((await Order.findById(codRes.data._id)).status, "pending");

    // Re-enable mock to confirm online payment creation rejects COD orders
    process.env.PAYMENT_MODE = prevMode;
    const payCod = await api("/api/payments/create-order", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ orderId: codRes.data._id })
    });
    assert.equal(payCod.status, 400);

    // Concurrent double-cancel must restore stock exactly once
    const [c1, c2] = await Promise.all([
      api(`/api/orders/${codRes.data._id}/cancel`, { method: "PATCH", headers: { Authorization: `Bearer ${userToken}` } }),
      api(`/api/orders/${codRes.data._id}/cancel`, { method: "PATCH", headers: { Authorization: `Bearer ${userToken}` } })
    ]);
    const statuses = [c1.status, c2.status].sort();
    assert.deepEqual(statuses, [200, 409]);
    assert.equal((await Product.findById(sampleProduct._id)).stock, beforeStock);
  });

  it("prevents overselling under concurrent checkout attempts for the last unit", async () => {
    const scarce = await Product.create({
      name: `Scarce Item ${Date.now()}`,
      category: "Accessories",
      price: 500,
      stock: 1
    });

    const payload = JSON.stringify({
      paymentMethod: "cod",
      items: [{ product: scarce._id.toString(), quantity: 1 }],
      shippingAddress: { name: "Alice", line1: "123 Main", city: "BLR", postalCode: "560001" }
    });
    const [r1, r2] = await Promise.all([
      api("/api/orders", { method: "POST", headers: { Authorization: `Bearer ${userToken}` }, body: payload }),
      api("/api/orders", { method: "POST", headers: { Authorization: `Bearer ${otherUserToken}` }, body: payload })
    ]);
    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [201, 409]);
    assert.equal((await Product.findById(scarce._id)).stock, 0);
    await Order.deleteMany({ "items.product": scarce._id.toString() });
  });

  it("limits per-user open COD orders to prevent demo inventory exhaustion", async () => {
    const bulkProd = await Product.create({
      name: `Demo Guard Item ${Date.now()}`,
      category: "Home",
      price: 200,
      stock: 50
    });
    const addr = { name: "Bob", line1: "10 Park St", city: "BLR", postalCode: "560001" };
    // Ensure a clean starting count regardless of which user won the prior concurrency race.
    const guardEmail = `cod-guard-${Date.now()}@example.com`;
    const guardReg = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: "COD Guard", email: guardEmail, password: "StrongPassword123!" })
    });
    assert.equal(guardReg.status, 201);
    const guardToken = guardReg.data.token;
    const createdIds = [];
    for (let i = 0; i < 5; i += 1) {
      const res = await api("/api/orders", {
        method: "POST",
        headers: { Authorization: `Bearer ${guardToken}` },
        body: JSON.stringify({ paymentMethod: "cod", items: [{ product: bulkProd._id.toString(), quantity: 1 }], shippingAddress: addr })
      });
      assert.equal(res.status, 201);
      createdIds.push(res.data._id);
    }

    const sixth = await api("/api/orders", {
      method: "POST",
      headers: { Authorization: `Bearer ${guardToken}` },
      body: JSON.stringify({ paymentMethod: "cod", items: [{ product: bulkProd._id.toString(), quantity: 1 }], shippingAddress: addr })
    });
    assert.equal(sixth.status, 429);
    assert.match(sixth.data.message, /open Cash-on-Delivery/i);

    // Cancelling one frees a slot and restores stock
    const cancelled = await api(`/api/orders/${createdIds[0]}/cancel`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${guardToken}` }
    });
    assert.equal(cancelled.status, 200);
    const replacement = await api("/api/orders", {
      method: "POST",
      headers: { Authorization: `Bearer ${guardToken}` },
      body: JSON.stringify({ paymentMethod: "cod", items: [{ product: bulkProd._id.toString(), quantity: 1 }], shippingAddress: addr })
    });
    assert.equal(replacement.status, 201);
  });

  it("enforces rate limiting on POST /api/orders", async () => {
    const limitedApp = createApp({ rateLimitPrefix: "orders-limit-test", rateLimitOverrides: { orders: 2, api: 100 } });
    const limitedServer = await new Promise((resolve) => {
      const s = limitedApp.listen(0, "127.0.0.1", () => resolve(s));
    });
    try {
      const { port } = limitedServer.address();
      const hit = () =>
        fetch(`http://127.0.0.1:${port}/api/orders`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${userToken}` },
          body: JSON.stringify({})
        });
      const r1 = await hit();
      const r2 = await hit();
      const r3 = await hit();
      assert.equal(r1.status, 400);
      assert.equal(r2.status, 400);
      assert.equal(r3.status, 429);
    } finally {
      await new Promise((resolve) => limitedServer.close(resolve));
    }
  });
});

describe("AI assistant demo fallback & rate limiting", () => {
  it("validates AI input and grounds demo fallback in catalog data", async () => {
    const empty = await api("/api/ai", { method: "POST", body: JSON.stringify({ message: "   " }) });
    assert.equal(empty.status, 400);

    const tooLong = await api("/api/ai", { method: "POST", body: JSON.stringify({ message: "a".repeat(1001) }) });
    assert.equal(tooLong.status, 400);

    const reply = await api("/api/ai", { method: "POST", body: JSON.stringify({ message: "footwear" }) });
    assert.equal(reply.status, 200);
    assert.equal(reply.data.mode, "demo");
    assert.match(reply.data.reply, /Test Sneakers/);
  });

  it("enforces rate limits on authentication endpoints", async () => {
    const limitedApp = createApp({ rateLimitPrefix: "auth-limit-test", rateLimitOverrides: { auth: 2, api: 100 } });
    const limitedServer = await new Promise((resolve) => {
      const s = limitedApp.listen(0, "127.0.0.1", () => resolve(s));
    });
    try {
      const { port } = limitedServer.address();
      const send = () =>
        fetch(`http://127.0.0.1:${port}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "x@example.com", password: "wrongpassword" })
        });
      const r1 = await send();
      const r2 = await send();
      const r3 = await send();
      assert.equal(r1.status, 401);
      assert.equal(r2.status, 401);
      assert.equal(r3.status, 429);
    } finally {
      await new Promise((resolve) => limitedServer.close(resolve));
    }
  });
});
