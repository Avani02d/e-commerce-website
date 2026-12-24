import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, describe, it } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createApp } from "../app.js";

let server;
let baseUrl;
const secret = crypto.randomBytes(32).toString("hex");
const fakeUserId = new mongoose.Types.ObjectId().toString();

before(async () => {
  process.env.NODE_ENV = "test";
  process.env.MONGO_URI = "mongodb://127.0.0.1:27099/unavailable";
  process.env.JWT_SECRET = secret;
  process.env.PAYMENT_MODE = "live";
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe("Database outage handling (HTTP 503)", () => {
  it("returns 503 on /api/health when MONGO_URI is configured but disconnected", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.ok, false);
    assert.equal(body.database, "unavailable");
  });

  it("returns 503 on auth, order, cart, and payment routes during DB outage", async () => {
    const token = jwt.sign({ id: fakeUserId, role: "user" }, secret, { algorithm: "HS256", expiresIn: "1h" });
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

    const authRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Outage", email: "o@example.com", password: "Password123!" })
    });
    assert.equal(authRes.status, 503);

    const ordersRes = await fetch(`${baseUrl}/api/orders`, { headers });
    assert.equal(ordersRes.status, 503);

    const cartRes = await fetch(`${baseUrl}/api/cart`, { headers });
    assert.equal(cartRes.status, 503);

    const payRes = await fetch(`${baseUrl}/api/payments/create-order`, {
      method: "POST",
      headers,
      body: JSON.stringify({ orderId: new mongoose.Types.ObjectId().toString() })
    });
    assert.equal(payRes.status, 503);
  });

  it("serves demo catalog fallback on GET /api/products during DB outage", async () => {
    const res = await fetch(`${baseUrl}/api/products`);
    assert.equal(res.status, 200);
    const items = await res.json();
    assert.ok(Array.isArray(items) && items.length > 0);
  });
});
