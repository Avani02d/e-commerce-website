import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createApp } from "../../app.js";
import User from "../../models/User.js";

export const PASSWORD = "correct-horse-battery";
export const ADDRESS = { name: "Test Person", line1: "1 Test Road", city: "Pune", state: "MH", postalCode: "411001" };

/** Another server on the same database, with its own request limits. */
export async function startServer(rateLimitOverrides, rateLimitPrefix = crypto.randomBytes(4).toString("hex")) {
  const server = await new Promise((resolve) => {
    const s = createApp({ rateLimitOverrides, rateLimitPrefix }).listen(0, "127.0.0.1", () => resolve(s));
  });
  return { root: `http://127.0.0.1:${server.address().port}/api`, close: () => new Promise((resolve) => server.close(resolve)) };
}

/** A real server on its own throwaway database. */
export async function startAdminApp(name) {
  Object.assign(process.env, {
    NODE_ENV: "test", JWT_SECRET: crypto.randomBytes(32).toString("hex"), PAYMENT_MODE: "mock",
    EMAIL_MODE: "preview", IMAGE_STORAGE_MODE: "local", CLIENT_URL: "http://localhost:5173"
  });
  const base = (process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017").replace(/\/$/, "");
  await mongoose.connect(`${base}/shopwise_${name}_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`, { serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.syncIndexes();
  const limits = Object.fromEntries(["api", "admin", "auth", "orders", "payments", "reviews", "coupons", "uploads", "roles"].map((k) => [k, 5000]));
  const { root, close } = await startServer(limits);
  const hash = await bcrypt.hash(PASSWORD, 4);

  async function person(role, label, extra = {}) {
    const user = await User.create({ name: `${label} Person`, email: `${label}@example.com`, password: hash, role, ...extra });
    const token = jwt.sign({ id: String(user._id), email: user.email, role }, process.env.JWT_SECRET, { algorithm: "HS256", expiresIn: "1h" });
    return { id: String(user._id), email: user.email, token };
  }
  async function call(method, path, { token, body, headers, raw } = {}) {
    const res = await fetch(`${root}${path}`, {
      method,
      headers: { ...(raw ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body))
    });
    const text = await res.text();
    let data = text;
    try { data = JSON.parse(text); } catch { /* CSV and empty answers stay text */ }
    return { status: res.status, data };
  }
  async function stop() {
    await close();
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
  return { person, call, stop };
}
