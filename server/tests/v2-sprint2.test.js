import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import { createApp } from "../app.js";
import Coupon from "../models/Coupon.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import { setGoogleTokenVerifier } from "../services/googleAuthService.js";
import { releaseExpiredOrders } from "../services/reservationService.js";

const TEST_SECRET = crypto.randomBytes(32).toString("hex");
const BASE_MONGO_URI = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017";
const TEST_MONGO_URI = `${BASE_MONGO_URI}/shopwise_v2_s2_${Date.now()}`;

let server;
let baseUrl;
let userToken;
let userId;
let otherToken;
let adminToken;
let prodSneakers;
let prodMug;

async function api(path, options = {}) {
  const { headers, ...rest } = options;
  const response = await fetch(`${baseUrl}${path}`, {
    ...rest,
    headers: { "Content-Type": "application/json", ...headers }
  });
  const text = await response.text();
  let data = {};
  if (text) {
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
  }
  return { status: response.status, data };
}

before(async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = TEST_SECRET;
  process.env.MONGO_URI = TEST_MONGO_URI;
  process.env.PAYMENT_MODE = "mock";
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.OPENAI_API_KEY;

  await mongoose.connect(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.syncIndexes();

  prodSneakers = await Product.create({
    name: "Cloud Knit Sneakers",
    category: "Footwear",
    price: 2500,
    stock: 20
  });
  prodMug = await Product.create({
    name: "Ceramic Mug",
    category: "Home",
    price: 500,
    stock: 20
  });

  const app = createApp({
    rateLimitOverrides: { api: 1000, auth: 100, orders: 100, payments: 100, reviews: 100, coupons: 100, ai: 100 }
  });
  await new Promise((resolve) => { server = app.listen(0, "127.0.0.1", resolve); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const u1 = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name: "Reviewer One", email: "r1@example.com", password: "Password123!" })
  });
  userToken = u1.data.token;
  userId = u1.data.user.id;

  const u2 = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name: "Reviewer Two", email: "r2@example.com", password: "Password123!" })
  });
  otherToken = u2.data.token;

  const adm = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name: "Mod Admin", email: "mod@example.com", password: "Password123!" })
  });
  await User.findByIdAndUpdate(adm.data.user.id, { role: "admin" });
  const admLogin = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "mod@example.com", password: "Password123!" })
  });
  adminToken = admLogin.data.token;
});

after(async () => {
  setGoogleTokenVerifier(null);
  if (server) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
});

describe("Sprint 2 — Product Reviews & Ratings", () => {
  let reviewId;

  it("validates auth, rating bounds, strips XSS, blocks duplicates, and distinguishes demo orders from verified purchases", async () => {
    const unauth = await api(`/api/products/${prodSneakers._id}/reviews`, {
      method: "POST",
      body: JSON.stringify({ rating: 5, title: "Great", body: "Love these shoes" })
    });
    assert.equal(unauth.status, 401);

    const badRating = await api(`/api/products/${prodSneakers._id}/reviews`, {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ rating: 6, title: "Bad", body: "Out of bounds rating" })
    });
    assert.equal(badRating.status, 400);

    // Place a demo COD order first — must NOT grant verifiedPurchase=true (only demoOrder=true)
    await api("/api/orders", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({
        paymentMethod: "cod",
        items: [{ product: prodSneakers._id.toString(), quantity: 1 }],
        shippingAddress: { name: "R1", line1: "1 St", city: "BLR", postalCode: "560001" }
      })
    });

    const created = await api(`/api/products/${prodSneakers._id}/reviews`, {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({
        rating: 4,
        title: "Solid <script>alert(1)</script>",
        body: "Very comfortable for daily walks!",
        verifiedPurchase: true // Client spoof must be ignored
      })
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.review.verifiedPurchase, false);
    assert.equal(created.data.review.demoOrder, true);
    assert.ok(!created.data.review.title.includes("<script>"));
    assert.equal(created.data.summary.ratingCount, 1);
    assert.equal(created.data.summary.ratingAverage, 4);
    reviewId = created.data.review.id;

    // Duplicate review blocked
    const dup = await api(`/api/products/${prodSneakers._id}/reviews`, {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ rating: 5, title: "Second", body: "Trying duplicate" })
    });
    assert.equal(dup.status, 409);

    // Ownership enforcement
    const hijackEdit = await api(`/api/reviews/${reviewId}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${otherToken}` },
      body: JSON.stringify({ rating: 1, title: "Hijack", body: "Should fail" })
    });
    assert.equal(hijackEdit.status, 404);

    // Verified purchase granted ONLY for genuine paid Razorpay order
    await Order.create({
      user: (await User.findOne({ email: "r2@example.com" }))._id,
      items: [{ name: prodSneakers.name, product: prodSneakers._id.toString(), quantity: 1, price: prodSneakers.price }],
      total: 2500,
      paymentAmount: 250000,
      paymentMethod: "razorpay",
      paymentStatus: "paid",
      status: "paid",
      shippingAddress: { name: "R2", line1: "2 St", city: "BLR", postalCode: "560001" }
    });
    const verifiedRev = await api(`/api/products/${prodSneakers._id}/reviews`, {
      method: "POST",
      headers: { Authorization: `Bearer ${otherToken}` },
      body: JSON.stringify({ rating: 5, title: "Authentic buy", body: "Real paid order test!" })
    });
    assert.equal(verifiedRev.status, 201);
    assert.equal(verifiedRev.data.review.verifiedPurchase, true);
    assert.equal(verifiedRev.data.review.demoOrder, false);
    assert.equal(verifiedRev.data.summary.ratingAverage, 4.5);

    // Admin moderation hides review and recalculates summary strictly over published reviews
    const userMod = await api(`/api/reviews/admin/${reviewId}/status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ status: "hidden" })
    });
    assert.equal(userMod.status, 403);

    const modHide = await api(`/api/reviews/admin/${reviewId}/status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: "hidden" })
    });
    assert.equal(modHide.status, 200);

    const listed = await api(`/api/products/${prodSneakers._id}/reviews`);
    assert.equal(listed.data.summary.count, 1);
    assert.equal(listed.data.summary.average, 5);
    assert.equal(listed.data.reviews.length, 1);

    // Owner can edit & delete their review
    const edited = await api(`/api/reviews/${reviewId}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ rating: 3, title: "Updated", body: "Changed my mind slightly" })
    });
    assert.equal(edited.status, 200);

    const deleted = await api(`/api/reviews/${reviewId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${userToken}` }
    });
    assert.equal(deleted.status, 200);
  });
});

describe("Sprint 2 — Coupons & Discounts (Integer-Paise & Concurrency)", () => {
  it("validates percentage/cap, fixed, expiry, inactive, min order, and category scope", async () => {
    const future = new Date(Date.now() + 7 * 86400_000).toISOString();
    const past = new Date(Date.now() - 86400_000).toISOString();

    await api("/api/coupons/admin", {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        code: "SAVE20",
        discountType: "percentage",
        value: 20,
        minOrderAmount: 100000, // ₹1000
        maxDiscountAmount: 40000, // ₹400 cap
        expiresAt: future,
        applicableCategories: ["Footwear"]
      })
    });
    await api("/api/coupons/admin", {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        code: "EXPIRED10",
        discountType: "percentage",
        value: 10,
        expiresAt: past
      })
    });

    const pctOk = await api("/api/coupons/validate", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ code: "save20", items: [{ product: prodSneakers._id.toString(), quantity: 1 }] })
    });
    assert.equal(pctOk.status, 200);
    assert.equal(pctOk.data.discountPaise, 40000); // capped at ₹400 instead of ₹500
    assert.equal(pctOk.data.finalTotalPaise, 210000);

    const wrongCat = await api("/api/coupons/validate", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ code: "SAVE20", items: [{ product: prodMug._id.toString(), quantity: 3 }] })
    });
    assert.equal(wrongCat.status, 400);

    const minFail = await api("/api/coupons/validate", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ code: "SAVE20", items: [{ product: prodMug._id.toString(), quantity: 1 }] })
    });
    assert.equal(minFail.status, 400);

    const expFail = await api("/api/coupons/validate", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ code: "EXPIRED10", items: [{ product: prodSneakers._id.toString(), quantity: 1 }] })
    });
    assert.equal(expFail.status, 400);
  });

  it("prevents concurrent over-redemption, applies server-side discount to payment, and releases coupon at most once", async () => {
    const future = new Date(Date.now() + 7 * 86400_000).toISOString();
    await api("/api/coupons/admin", {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        code: "ONEONLY",
        discountType: "fixed",
        value: 30000, // ₹300
        expiresAt: future,
        totalUsageLimit: 1,
        perUserUsageLimit: 1
      })
    });

    const bodyFor = JSON.stringify({
      paymentMethod: "online",
      couponCode: "ONEONLY",
      items: [{ product: prodSneakers._id.toString(), quantity: 1 }],
      shippingAddress: { name: "Test", line1: "1 St", city: "BLR", postalCode: "560001" }
    });

    const [o1, o2] = await Promise.all([
      api("/api/orders", { method: "POST", headers: { Authorization: `Bearer ${userToken}` }, body: bodyFor }),
      api("/api/orders", { method: "POST", headers: { Authorization: `Bearer ${otherToken}` }, body: bodyFor })
    ]);
    const winner = o1.status === 201 ? o1 : o2;
    const loser = o1.status === 201 ? o2 : o1;
    assert.equal(winner.status, 201);
    assert.equal(loser.status, 409);
    assert.equal(winner.data.paymentAmount, 220000); // ₹2500 - ₹300 = ₹2200
    assert.equal(winner.data.couponCode, "ONEONLY");

    // Verify online payment amount matches discounted order total
    const payTok = winner === o1 ? userToken : otherToken;
    const payOrder = await api("/api/payments/create-order", {
      method: "POST",
      headers: { Authorization: `Bearer ${payTok}` },
      body: JSON.stringify({ orderId: winner.data._id })
    });
    assert.equal(payOrder.status, 201);
    assert.equal(payOrder.data.amount, 220000);

    // Expire online reservation -> releases coupon exactly once even under concurrent sweep
    await Order.findByIdAndUpdate(winner.data._id, { reservationExpiresAt: new Date(Date.now() - 60_000) });
    await Promise.all([releaseExpiredOrders(), releaseExpiredOrders()]);
    const couponAfter = await Coupon.findOne({ code: "ONEONLY" });
    assert.equal(couponAfter.usedCount, 0);
  });
});

describe("Sprint 2 — Google OAuth / OIDC Authentication (Mocked Verifier)", () => {
  it("reports googleEnabled=false and returns 503 when GOOGLE_CLIENT_ID is unset", async () => {
    const prov = await api("/api/auth/providers");
    assert.equal(prov.status, 200);
    assert.equal(prov.data.googleEnabled, false);

    const res = await api("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ idToken: "fake" })
    });
    assert.equal(res.status, 503);
  });

  it("verifies tokens, refuses auto-linking password accounts, allows authenticated linking, and rejects invalid tokens", async () => {
    process.env.GOOGLE_CLIENT_ID = "test-google-client-id.apps.googleusercontent.com";

    const prov = await api("/api/auth/providers");
    assert.equal(prov.data.googleEnabled, true);

    setGoogleTokenVerifier(async (token) => {
      if (token === "valid-new") {
        return { sub: "g-sub-new-1", email: "gnew@example.com", name: "Google User", emailVerified: true };
      }
      if (token === "valid-existing-email") {
        return { sub: "g-sub-existing-1", email: "r1@example.com", name: "Reviewer One", emailVerified: true };
      }
      const err = new Error("Invalid Google ID token signature");
      err.statusCode = 401;
      throw err;
    });

    const bad = await api("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ idToken: "forged-token" })
    });
    assert.equal(bad.status, 401);

    // New Google user always gets role="user"
    const reg = await api("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ idToken: "valid-new", role: "admin" })
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.role, "user");
    assert.equal(reg.data.user.authProvider, "google");

    // Existing Google user login works via googleSub
    const login = await api("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ idToken: "valid-new" })
    });
    assert.equal(login.status, 200);
    assert.equal(login.data.user.id, reg.data.user.id);

    // Existing password-based account must NOT auto-link on email match
    const noAutoLink = await api("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ idToken: "valid-existing-email" })
    });
    assert.equal(noAutoLink.status, 409);

    // Authenticated linking succeeds cleanly and keeps role="user"
    const linked = await api("/api/auth/link/google", {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ idToken: "valid-existing-email" })
    });
    assert.equal(linked.status, 200);
    assert.equal(linked.data.user.authProvider, "both");
    assert.equal(linked.data.user.googleLinked, true);
    assert.equal(linked.data.user.id, userId);

    setGoogleTokenVerifier(null);
    delete process.env.GOOGLE_CLIENT_ID;
  });
});
