import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { CATALOG } from "../data/catalog.js";
import AuditLog from "../models/AuditLog.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import StockMovement from "../models/StockMovement.js";
import { isComplete, syncCatalog } from "../services/catalogSeed.js";
import { ADDRESS, startAdminApp } from "./lib/adminHarness.js";

// The live shop's settings: production, no online payments, no uploads.
describe("Release with the live shop's settings", () => {
  let app;
  let admin;
  let buyer;
  const saved = {};
  const live = { NODE_ENV: "production", PAYMENT_MODE: "disabled", ALLOW_LIVE_PAYMENTS: "false", IMAGE_STORAGE_MODE: "disabled", EMAIL_MODE: "disabled" };

  before(async () => {
    app = await startAdminApp("release");
    admin = await app.person("admin", "release-admin");
    buyer = await app.person("user", "release-buyer");
    for (const key of Object.keys(live)) saved[key] = process.env[key];
    Object.assign(process.env, live);
  });
  after(async () => {
    Object.assign(process.env, saved);
    await app.stop();
  });

  it("takes cash on delivery and refuses online payment", async () => {
    const product = await Product.create({ name: "Live Mug", category: "Home", price: 100, stock: 5 });
    const body = (paymentMethod) => ({ items: [{ product: String(product._id), quantity: 1 }], shippingAddress: ADDRESS, paymentMethod });
    const cod = await app.call("POST", "/orders", { token: buyer.token, body: body("cod") });
    assert.equal(cod.status, 201);
    assert.equal((await Order.findById(cod.data._id)).paymentMethod, "cod");
    assert.equal((await Product.findById(product._id)).stock, 4);
    const online = await app.call("POST", "/orders", { token: buyer.token, body: body("razorpay") });
    assert.ok(online.status >= 400, `online order was answered with ${online.status}`);
    for (const path of ["/payments/create-order", "/payments/verify"]) {
      assert.equal((await app.call("POST", path, { token: buyer.token, body: { orderId: cod.data._id } })).status, 503, path);
    }
    assert.equal((await Product.findById(product._id)).stock, 4, "a refused order takes no stock");
    for (const status of ["shipped", "delivered"]) {
      assert.equal((await app.call("PATCH", `/orders/admin/${cod.data._id}/status`, { token: admin.token, body: { status } })).status, 200, status);
    }
  });

  it("keeps every option when several are put into the cart at the same moment", async () => {
    const sizes = ["S", "M", "L", "XL"].map((name) => ({ name, sku: `LS-${name}`, price: 100, stock: 5 }));
    const { data: product, status } = await app.call("POST", "/products", { token: admin.token, body: { name: "Live Shirt", description: "Plain shirt", category: "Clothing", price: 100, stock: 20, variants: sizes } });
    assert.equal(status, 201);
    const answers = await Promise.all(product.variants.map((v) => app.call("POST", "/cart/items", { token: buyer.token, body: { productId: product._id, variantId: v._id, quantity: 1 } })));
    assert.deepEqual(answers.map((r) => r.status < 300), [true, true, true, true], JSON.stringify(answers.map((r) => r.data.message)));
    const { data: cart } = await app.call("GET", "/cart", { token: buyer.token });
    assert.equal(cart.items.length, 4);
    assert.equal((await app.call("DELETE", "/cart", { token: buyer.token })).status < 300, true);
  });

  it("refuses uploads instead of losing them, and keeps the rest of the product editor working", async () => {
    const product = await Product.create({ name: "Live Lamp", category: "Home", price: 100, stock: 5 });
    assert.equal((await app.call("GET", "/uploads/status", { token: admin.token })).data.mode, "disabled");
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    const upload = await app.call("POST", `/uploads/products/${product._id}/images`, { token: admin.token, raw: png, headers: { "Content-Type": "image/png" } });
    assert.equal(upload.status, 503);
    assert.equal((await app.call("PUT", `/products/${product._id}`, { token: admin.token, body: { price: 120 } })).data.price, 120);
  });

  it("adds only products that have all their images", async () => {
    const report = await syncCatalog({ apply: true });
    const complete = CATALOG.filter((item) => isComplete(item)).map((item) => item.key);
    assert.deepEqual(report.inserted.map((i) => i.key).sort(), [...complete].sort());
    assert.equal(report.waitingForImages.length, CATALOG.length - complete.length);
    const waiting = new Set(CATALOG.filter((item) => !isComplete(item)).map((item) => item.name));
    const shown = (await app.call("GET", "/products")).data.map((p) => p.name);
    assert.deepEqual(shown.filter((name) => waiting.has(name)), []);
    assert.equal(complete.length, 17, "products released with v4.1.0");
    assert.equal(waiting.size, 15, "products that stay hidden");
  });

  it("the admin area manages every released product", async () => {
    const as = (method, url, body) => app.call(method, url, { token: admin.token, body });
    const visible = async () => (await app.call("GET", "/products")).data.map((p) => p.name);
    const released = await Product.find({ catalogKey: { $exists: true } }).lean();
    assert.equal(released.length, 17);
    for (const { _id, name, price, stock, images, attributes } of released) {
      const opened = await as("GET", `/admin/products/${_id}`);
      assert.equal(opened.status, 200, name);
      assert.equal((await as("PUT", `/products/${_id}`, { price: price + 1 })).status, 200, `${name}: price`);
      assert.equal((await as("POST", "/admin/inventory/adjust", { reason: "restock", items: [{ productId: String(_id), mode: "add", value: 3 }] })).status, 200, `${name}: stock`);
      const now = await Product.findById(_id).lean();
      assert.deepEqual([now.price, now.stock], [price + 1, stock + 3], name);
      assert.deepEqual([now.images, now.attributes], [images, attributes], `${name}: pictures and details stay`);
      assert.equal((await as("PATCH", `/admin/products/${_id}/status`, { status: "archived" })).status, 200, `${name}: archive`);
      assert.ok(!(await visible()).includes(name), `${name}: hidden when archived`);
      assert.equal((await as("PATCH", `/admin/products/${_id}/status`, { status: "active" })).status, 200, `${name}: publish`);
      assert.ok((await visible()).includes(name), `${name}: shown again`);
    }
  });

  it("the index script reports first, creates what is missing and keeps the data", async () => {
    const { host, port, name } = mongoose.connection;
    const script = fileURLToPath(new URL("../scripts/createIndexes.js", import.meta.url));
    const run = (args, address = host) => spawnSync(process.execPath, [script, ...args], { env: { ...process.env, MONGO_URI: `mongodb://${address}:${port}/${name}` }, encoding: "utf8", timeout: 20000 });
    await AuditLog.collection.dropIndexes();
    await StockMovement.collection.dropIndexes();
    const products = await Product.countDocuments();
    assert.match(run([]).stdout, /Report only[\s\S]*missing {2}auditlogs[\s\S]*4 missing/);
    assert.equal((await AuditLog.collection.indexes()).length, 1, "a report writes nothing");
    assert.notEqual(run(["--aply"]).status, 0);
    assert.doesNotMatch(run(["--apply"], "localtest.me").stdout, /Creating/);
    assert.match(run(["--apply"]).stdout, /4 created/);
    assert.match(run([]).stdout, /0 missing/);
    assert.equal(await Product.countDocuments(), products);
  });

  it("the index check only reads, and finds missing indexes, conflicts and duplicates", async () => {
    const { host, port, name } = mongoose.connection;
    const script = fileURLToPath(new URL("../scripts/checkIndexes.js", import.meta.url));
    const run = (database = name) => spawnSync(process.execPath, [script, `--database=${database}`], { env: { ...process.env, MONGO_URI: `mongodb://${host}:${port}/${name}` }, encoding: "utf8", timeout: 20000 });
    await Promise.all(Object.values(mongoose.models).map((model) => model.createIndexes()));
    const clean = run();
    assert.equal(clean.status, 0, clean.stdout + clean.stderr);
    assert.match(clean.stdout, /0 missing, 0 problems/);
    assert.notEqual(run("another").status, 0, "refuses a database with another name");

    const { insertedIds } = await Product.collection.insertMany([{ name: "Twin A" }, { name: "Twin B" }]);
    try {
      await Product.collection.dropIndex("catalogKey_1");
      await Product.collection.updateMany({ _id: { $in: Object.values(insertedIds) } }, { $set: { catalogKey: "secret-twin" } });
      await AuditLog.collection.dropIndex("createdAt_-1");
      await AuditLog.collection.createIndex({ createdAt: -1 }, { sparse: true });
      const broken = run();
      assert.equal(broken.status, 1);
      assert.match(broken.stdout, /MISSING {3}\{"catalogKey":1\}.*1 VALUES ARE USED TWICE/);
      assert.match(broken.stdout, /CONFLICT {2}\{"createdAt":-1\}/);
      assert.match(broken.stdout, /1 missing, 2 problems/);
      assert.doesNotMatch(broken.stdout, /secret-twin|Twin A/, "no contents of records");
      assert.ok(!(await Product.collection.indexes()).some((i) => i.name === "catalogKey_1"), "a check creates nothing");
    } finally {
      await Product.collection.deleteMany({ _id: { $in: Object.values(insertedIds) } });
      await AuditLog.collection.dropIndex("createdAt_-1");
      await Product.createIndexes();
      await AuditLog.createIndexes();
    }
  });

  it("the record check only reads, and notices a changed or missing record", async () => {
    const { host, port, name } = mongoose.connection;
    const script = fileURLToPath(new URL("../scripts/recordCounts.js", import.meta.url));
    const saved = path.join(os.tmpdir(), `${name}.json`);
    const run = (...args) => spawnSync(process.execPath, [script, ...args], { env: { ...process.env, MONGO_URI: `mongodb://${host}:${port}/${name}` }, encoding: "utf8", timeout: 20000 }).stdout;
    try {
      assert.match(run(`--save=${saved}`), /Only read, nothing written/);
      assert.doesNotMatch(fs.readFileSync(saved, "utf8"), /release-buyer|Test Road/, "no personal data in the file");
      assert.doesNotMatch(run(`--compare=${saved}`), /different|missing now/);
      await Product.updateOne({ name: "Live Mug" }, { price: 1 });
      await Order.collection.drop();
      const after = run(`--compare=${saved}`);
      assert.match(after, /products .*different/);
      assert.match(after, /orders: missing now, had 1/);
      assert.match(after, /1 changed, 0 missing\s+Live Mug/);
    } finally {
      fs.rmSync(saved, { force: true });
    }
  });
});
