import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import AuditLog from "../models/AuditLog.js";
import Cart from "../models/Cart.js";
import Notification from "../models/Notification.js";
import Product from "../models/Product.js";
import StockMovement from "../models/StockMovement.js";
import { readProduct } from "../services/productService.js";
import { ADDRESS, startAdminApp } from "./lib/adminHarness.js";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

describe("Admin catalog and inventory", () => {
  let app, admin, user;
  const as = (who) => (method, path, body) => app.call(method, path, { token: who.token, body });
  let adminCall, userCall;
  const shoe = (extra = {}) => ({
    name: "Trail Shoe", category: "Footwear", family: "sneakers", brand: "Northpeak", colour: "Olive", subcategory: "Everyday shoes",
    shortDescription: "Grippy", sku: "ts-1", tags: ["Trail", "trail", "hiking"], features: ["Lug sole"], specs: { Care: "Wipe clean" },
    attributes: { upper: "Mesh", water_resistant: true, weight_g: 310 },
    variants: [
      { name: "Olive / 8", colour: "Olive", size: "8", sku: "ts-ol-8", price: 3200, stock: 4 },
      { name: "Black / 9", colour: "Black", size: "9", sku: "ts-bk-9", price: 2900, stock: 20 }
    ],
    ...extra
  });
  const order = (items, who = userCall) => who("POST", "/orders", { items, shippingAddress: ADDRESS });

  before(async () => {
    app = await startAdminApp("admin_catalog");
    admin = await app.person("admin", "boss");
    user = await app.person("user", "shopper");
    adminCall = as(admin);
    userCall = as(user);
  });
  after(() => app?.stop());

  it("validates every field and reports errors by field", () => {
    const bad = readProduct({
      name: "", category: "x".repeat(81), family: "spaceships", sku: "no spaces!", status: "gone", lowStockThreshold: -1,
      variants: [{ name: "A", price: -1, stock: 1.5 }, { name: "a", price: 1, stock: 1 }]
    });
    for (const field of ["name", "category", "family", "sku", "status", "lowStockThreshold", "variants.0.price", "variants.0.stock", "variants.1.name"]) {
      assert.ok(bad.errors[field], `expected an error for ${field}`);
    }
    assert.ok(readProduct({ name: "A", category: "B", price: 1, family: "mugs", attributes: { capacity_ml: "lots" } }).errors["attributes.capacity_ml"]);
    assert.ok(readProduct({ name: "A", category: "B", price: 1, attributes: { capacity_ml: 3 } }).errors.attributes);
    assert.ok(readProduct({ name: "A", category: "B", price: null }).errors.price, "an empty price is not zero");
    assert.ok(readProduct({ name: "A", category: "B", price: [5] }).errors.price);
    assert.equal(readProduct({ name: "A", category: "B", price: 5, soldCount: 99, ratingAverage: 5 }).data.soldCount, undefined);
  });

  it("creates products with all catalog fields; price and stock follow the options", async () => {
    const { status, data } = await adminCall("POST", "/products", shoe());
    assert.equal(status, 201);
    assert.equal(data.price, 2900);
    assert.equal(data.stock, 24);
    assert.equal(data.sku, "TS-1");
    assert.deepEqual(data.tags, ["trail", "hiking"]);
    assert.deepEqual(data.attributes, { upper: "Mesh", water_resistant: true, weight_g: 310 });
    assert.equal(await StockMovement.countDocuments({ product: data._id, type: "initial" }), 2);
    assert.equal(await AuditLog.countDocuments({ action: "product.create", entityId: data._id }), 1);

    const clash = await adminCall("POST", "/products", shoe({ name: "Other", sku: "TS-OL-8", variants: [] , price: 1 }));
    assert.equal(clash.status, 409);
    const bad = await adminCall("PUT", `/products/${data._id}`, { price: 5 });
    assert.equal(bad.status, 400);
  });

  it("sells options at their own price and stock, and returns them on cancellation", async () => {
    const product = await Product.findOne({ name: "Trail Shoe" }).lean();
    const [olive, black] = product.variants;
    const id = String(product._id);

    assert.equal((await userCall("POST", "/cart/items", { productId: id })).status, 400, "an option is required");
    assert.equal((await userCall("POST", "/cart/items", { productId: id, variantId: String(olive._id), quantity: 5 })).status, 409);
    await userCall("POST", "/cart/items", { productId: id, variantId: String(olive._id), quantity: 1 });
    const cart = await userCall("POST", "/cart/items", { productId: id, variantId: String(black._id), quantity: 2 });
    assert.equal(cart.data.items.length, 2);
    const changed = await userCall("PUT", `/cart/items/${id}?variant=${black._id}`, { quantity: 3 });
    assert.deepEqual(changed.data.items.map((i) => i.quantity), [1, 3]);
    const removed = await userCall("DELETE", `/cart/items/${id}?variant=${olive._id}`);
    assert.deepEqual(removed.data.items.map((i) => i.variant), [String(black._id)]);

    assert.equal((await order([{ product: id, quantity: 1 }])).status, 409, "no option chosen");
    const placed = await order([{ product: id, variant: String(olive._id), quantity: 2 }, { product: id, variant: String(black._id), quantity: 1 }]);
    assert.equal(placed.status, 201);
    assert.equal(placed.data.total, 2 * 3200 + 2900);
    assert.equal(placed.data.items[0].name, "Trail Shoe (Olive / 8)");
    assert.equal(placed.data.items[0].sku, "TS-OL-8");
    let now = await Product.findById(id).lean();
    assert.deepEqual([now.stock, ...now.variants.map((v) => v.stock)], [21, 2, 19]);

    assert.equal((await userCall("PATCH", `/orders/${placed.data._id}/cancel`)).status, 200);
    now = await Product.findById(id).lean();
    assert.deepEqual([now.stock, now.soldCount, ...now.variants.map((v) => v.stock)], [24, 0, 4, 20]);
    const history = await StockMovement.find({ order: placed.data._id }).sort({ _id: 1 }).lean();
    assert.deepEqual(history.map((m) => [m.type, m.delta]), [["order", -2], ["order", -1], ["cancellation", 2], ["cancellation", 1]]);
  });

  it("prices coupons by the chosen option", async () => {
    await adminCall("POST", "/coupons/admin", { code: "TENOFF", discountType: "percentage", value: 10, expiresAt: new Date(Date.now() + 1e8).toISOString() });
    const product = await Product.findOne({ name: "Trail Shoe" }).lean();
    const ok = await userCall("POST", "/coupons/validate", { code: "TENOFF", items: [{ product: String(product._id), variant: String(product.variants[0]._id), quantity: 1 }] });
    assert.equal(ok.data.discount, 320);
  });

  it("never oversells the last unit of an option", async () => {
    const { data } = await adminCall("POST", "/products", shoe({ name: "Last One", sku: "", variants: [{ name: "S", price: 10, stock: 1 }, { name: "M", price: 10, stock: 50 }] }));
    const line = [{ product: data._id, variant: data.variants[0]._id, quantity: 1 }];
    const results = await Promise.all(Array.from({ length: 5 }, () => order(line)));
    assert.equal(results.filter((r) => r.status === 201).length, 1);
    const now = await Product.findById(data._id).lean();
    assert.deepEqual([now.stock, now.variants[0].stock], [50, 0]);
  });

  it("keeps sales that happen while an administrator edits", async () => {
    const { data } = await adminCall("POST", "/products", { name: "Busy", category: "Home", price: 100, stock: 100 });
    // Edits with and without options racing against stock changes.
    const variants = [{ name: "One", price: 100, stock: 60 }, { name: "Two", price: 120, stock: 40 }];
    const withOptions = (await adminCall("PUT", `/products/${data._id}`, { variants })).data;
    const keep = withOptions.variants.map(({ _id, name, price }) => ({ _id, name, price: price + 1 }));
    const sale = () => adminCall("POST", "/admin/inventory/adjust", { reason: "correction", items: [{ productId: data._id, variantId: withOptions.variants[0]._id, mode: "add", value: -1 }] });
    const done = await Promise.all([sale(), adminCall("PUT", `/products/${data._id}`, { variants: keep }), sale(), sale()]);
    assert.ok(done.every((r) => r.status === 200));
    const now = await Product.findById(data._id).lean();
    assert.deepEqual([now.stock, now.variants[0].stock, now.price], [97, 57, 101]);
  });

  it("hides drafts and archived products from every storefront route", async () => {
    const { data: hidden } = await adminCall("POST", "/products", { name: "Secret Lamp", category: "Home", price: 100, stock: 5 });
    await userCall("POST", "/cart/items", { productId: hidden._id });
    for (const status of ["draft", "archived"]) {
      assert.equal((await adminCall("PATCH", `/admin/products/${hidden._id}/status`, { status })).status, 200);
      assert.equal((await app.call("GET", `/products/${hidden._id}`)).status, 404);
      assert.ok(!(await app.call("GET", "/products")).data.some((p) => p._id === hidden._id));
      assert.ok(!JSON.stringify((await app.call("GET", "/products/search?q=secret%20lamp")).data).includes(hidden._id));
      assert.ok(!JSON.stringify((await app.call("GET", "/recommendations")).data).includes(hidden._id));
      assert.equal((await userCall("POST", "/cart/items", { productId: hidden._id })).status, 404);
      assert.equal((await order([{ product: hidden._id, quantity: 1 }])).status, 409);
      const cart = await userCall("GET", "/cart");
      assert.ok(!JSON.stringify(cart.data.items.map((i) => i.product)).includes(hidden._id));
    }
    await adminCall("PATCH", `/admin/products/${hidden._id}/status`, { status: "active" });
    assert.equal((await app.call("GET", `/products/${hidden._id}`)).status, 200);
  });

  it("duplicates as a draft without stock or SKUs, and copies can be repeated", async () => {
    const source = await Product.findOne({ name: "Trail Shoe" }).lean();
    const first = (await adminCall("POST", `/admin/products/${source._id}/duplicate`)).data;
    const second = (await adminCall("POST", `/admin/products/${source._id}/duplicate`)).data;
    assert.deepEqual([first.name, second.name], ["Trail Shoe (copy)", "Trail Shoe (copy 2)"]);
    assert.deepEqual([first.status, first.stock, first.price, first.variants.length, first.variants[0].sku], ["draft", 0, 2900, 2, ""]);
    assert.equal(first.catalogKey, undefined);
    assert.equal(first.specs.Care, "Wipe clean");
  });

  it("uploads, arranges and removes images; shared files survive until nobody uses them", async () => {
    const { data: product } = await adminCall("POST", "/products", { name: "Pictured", category: "Home", price: 1, stock: 1 });
    const upload = (alt) => app.call("POST", `/uploads/products/${product._id}/images`, { token: admin.token, raw: PNG, headers: { "Content-Type": "image/png", "X-Image-Alt": encodeURIComponent(alt) } });
    await upload("Front — olive");
    const { data: { product: two } } = await upload("Back");
    assert.equal(two.images[0].alt, "Front — olive");
    const [a, b] = two.images;
    const arranged = await adminCall("PUT", `/admin/products/${product._id}/images`, { images: [{ id: b._id, alt: "Rear <b>" }, { id: a._id }] });
    assert.deepEqual(arranged.data.images.map((i) => [i._id, i.isPrimary]), [[b._id, true], [a._id, false]]);
    assert.equal(arranged.data.images[0].alt, "Rear b");
    assert.equal(arranged.data.image, b.url);
    assert.equal((await adminCall("PUT", `/admin/products/${product._id}/images`, { images: [{ id: b._id }] })).status, 409);

    const { existsSync } = await import("node:fs");
    const { LOCAL_UPLOAD_DIR } = await import("../services/imageStorageService.js");
    const file = `${LOCAL_UPLOAD_DIR}/${b.url.split("/").pop()}`;
    const { data: copy } = await adminCall("POST", `/admin/products/${product._id}/duplicate`);
    await adminCall("DELETE", `/uploads/products/${product._id}/images/${b._id}`);
    assert.ok(existsSync(file), "the copy still shows this file");
    await adminCall("DELETE", `/products/${copy._id}`);
    assert.ok(!existsSync(file), "nobody uses it any more");
    await adminCall("DELETE", `/products/${product._id}`);
  });

  it("searches, filters, sorts, pages and counts", async () => {
    await Product.insertMany(Array.from({ length: 25 }, (_, i) => ({ name: `Bulk ${String(i).padStart(2, "0")}`, category: "Bulk", brand: "Acme (x)", price: i, stock: i })));
    const page = (await adminCall("GET", "/admin/products?category=Bulk&sort=name&page=2&limit=10")).data;
    assert.equal(page.items[0].name, "Bulk 10");
    assert.deepEqual([page.pagination.total, page.pagination.totalPages], [25, 3]);
    assert.equal((await adminCall("GET", `/admin/products?q=${encodeURIComponent("acme (x")}`)).data.pagination.total, 25, "search text is not a pattern");
    assert.equal((await adminCall("GET", "/admin/products?q=ts-bk-9")).data.items[0].name, "Trail Shoe");
    assert.equal((await adminCall("GET", "/admin/products?category=Bulk&stock=out")).data.pagination.total, 1);
    assert.equal((await adminCall("GET", "/admin/products?category=Bulk&stock=low")).data.pagination.total, 10);
    assert.equal((await adminCall("GET", "/admin/products?q[$ne]=x&status[$gt]=")).status, 200);
    assert.ok((await adminCall("GET", "/admin/products/options")).data.families.length >= 9);
  });

  it("applies bulk actions and reports what could not be done", async () => {
    const some = (await Product.find({ category: "Bulk" }).sort({ name: 1 }).limit(3).lean()).map((p) => String(p._id));
    const archived = await adminCall("POST", "/admin/products/bulk", { ids: some, action: "archived" });
    assert.equal(archived.data.done.length, 3);
    assert.equal((await adminCall("GET", "/admin/products?category=Bulk")).data.counts.archived, 3);
    await adminCall("POST", "/admin/products/bulk", { ids: some, action: "active" });

    const { data: open } = await order([{ product: String((await Product.findOne({ name: "Bulk 09" }))._id), quantity: 1 }]);
    const mixed = await adminCall("POST", "/admin/products/bulk", { ids: [some[0], open.items[0].product], action: "delete" });
    assert.deepEqual(mixed.data.done, [some[0]]);
    assert.match(mixed.data.failed[0].message, /open order/);
    assert.equal((await adminCall("POST", "/admin/products/bulk", { ids: ["x"], action: "delete" })).status, 400);
    assert.equal((await adminCall("POST", "/admin/products/bulk", { ids: some, action: "explode" })).status, 400);
  });

  it("deleting a product takes it out of carts", async () => {
    const { data } = await adminCall("POST", "/products", { name: "Doomed", category: "Home", price: 1, stock: 5 });
    await userCall("POST", "/cart/items", { productId: data._id });
    assert.equal((await adminCall("DELETE", `/products/${data._id}`)).status, 200);
    assert.equal(await Cart.countDocuments({ "items.product": data._id }), 0);
  });

  it("adjusts stock in bulk with history, and refuses what makes no sense", async () => {
    const products = await Product.find({ name: { $in: ["Bulk 20", "Bulk 21"] } }).sort({ name: 1 }).lean();
    const [a, b] = products.map((p) => String(p._id));
    const { data } = await adminCall("POST", "/admin/inventory/adjust", {
      reason: "restock", note: "Delivery 12", items: [{ productId: a, mode: "add", value: 30 }, { productId: b, mode: "add", value: -500 }]
    });
    assert.deepEqual([data.changed, data.failed], [1, 1]);
    assert.deepEqual([data.results[0].before, data.results[0].after], [20, 50]);
    const [entry] = (await adminCall("GET", `/admin/inventory/movements?product=${a}`)).data.items;
    assert.deepEqual([entry.type, entry.delta, entry.stockAfter, entry.note, entry.actorEmail], ["restock", 30, 50, "Delivery 12", admin.email]);
    const line = { productId: a, mode: "set", value: 1 };
    for (const body of [
      { reason: "order", items: [line] }, { reason: "restock", items: [] }, { reason: "restock", items: [line, line] },
      { reason: "restock", items: [{ ...line, value: -1 }] }, { reason: "restock", items: [{ ...line, value: "5" }] }, { reason: "restock", items: [{ ...line, productId: { $ne: 1 } }] }
    ]) assert.equal((await adminCall("POST", "/admin/inventory/adjust", body)).status, 400);
  });

  it("lists stock per option with its own low-stock level", async () => {
    const shoeId = String((await Product.findOne({ name: "Trail Shoe" }))._id);
    const rows = (await adminCall("GET", "/admin/inventory?q=trail%20shoe&limit=100")).data.items.filter((r) => r.productId === shoeId);
    assert.deepEqual(rows.map((r) => [r.variantName, r.stock, r.state]), [["Olive / 8", 4, "low"], ["Black / 9", 20, "ok"]]);
    await adminCall("PUT", `/products/${shoeId}`, { lowStockThreshold: 3 });
    const low = (await adminCall("GET", "/admin/inventory?q=trail%20shoe&state=low&limit=100")).data.items;
    assert.ok(!low.some((r) => r.productId === shoeId));
  });

  it("works with products and orders saved before options, status and SKUs existed", async () => {
    const { insertedId } = await Product.collection.insertOne({ name: "Old Vase", category: "Heritage", price: 500, stock: 6, description: "", image: "", createdAt: new Date(), updatedAt: new Date() });
    const id = String(insertedId);
    const listed = (await adminCall("GET", "/admin/products?category=Heritage&status=active")).data;
    assert.deepEqual([listed.items[0]?._id, listed.items[0]?.status, listed.counts.active], [id, "active", 1]);
    assert.ok((await app.call("GET", "/products")).data.some((p) => p._id === id));
    assert.equal((await adminCall("GET", "/admin/inventory?category=Heritage")).data.items[0].state, "low");
    const adjusted = await adminCall("POST", "/admin/inventory/adjust", { reason: "restock", items: [{ productId: id, mode: "add", value: 4 }] });
    assert.equal(adjusted.data.results[0].after, 10);
    const { default: Order } = await import("../models/Order.js");
    await Order.updateMany({}, { $set: { status: "delivered" } });
    const placed = await order([{ product: id, quantity: 1 }]);
    assert.equal(placed.status, 201);
    await Order.collection.updateOne({ _id: (await Order.findById(placed.data._id))._id }, { $unset: { "items.0.variant": "", "items.0.variantName": "", "items.0.sku": "" } });
    assert.equal((await userCall("PATCH", `/orders/${placed.data._id}/cancel`)).status, 200);
    assert.equal((await adminCall("PUT", `/products/${id}`, { name: "Older Vase" })).data.stock, 10);
    assert.equal((await adminCall("PATCH", `/admin/products/${id}/status`, { status: "archived" })).data.status, "archived");
    assert.equal((await app.call("GET", `/products/${id}`)).status, 404);
  });

  it("alerts administrators once when a sale crosses the low-stock level", async () => {
    const { data } = await adminCall("POST", "/products", { name: "Alerting", category: "Home", price: 1, stock: 12, lowStockThreshold: 10 });
    const buy = (quantity) => order([{ product: data._id, quantity }]);
    // Counted for this product only: the shopper's open-order limit is five, so free them first.
    const { default: Order } = await import("../models/Order.js");
    await Order.updateMany({}, { $set: { status: "delivered" } });
    const alerts = () => Notification.countDocuments({ type: "low_stock_alert", subject: /Alerting/ });
    await buy(1); assert.equal(await alerts(), 0);
    await buy(1); assert.equal(await alerts(), 1);
    await buy(1); assert.equal(await alerts(), 1);
    await buy(9); assert.equal(await alerts(), 2, "sold out is a new alert");
  });
});
