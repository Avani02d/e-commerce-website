import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { createApp } from "../app.js";
import { pickForComparison } from "../controllers/aiController.js";
import { CATALOG } from "../data/catalog.js";
import { FAMILIES } from "../data/families.js";
import Product from "../models/Product.js";
import { demoCatalog, isComplete, syncCatalog } from "../services/catalogSeed.js";
import { buildComparisonMatrix } from "../services/comparisonService.js";
import { cleanAttributes, familyOf } from "../services/familyService.js";
import { rankSimilar } from "../services/recommendationService.js";
import { searchProductsHybrid } from "../services/searchService.js";

const catalog = demoCatalog();
const get = (key) => catalog.find((p) => p.catalogKey === key);
const search = (q, filters) => searchProductsHybrid(catalog, q, filters);
const keys = (outcome) => outcome.results.map((r) => r.product.catalogKey);
const compare = (...names) => buildComparisonMatrix(names.map((n) => (typeof n === "string" ? get(n) : n)));
const row = (matrix, key) => matrix.rows.find((r) => r.key === key);

describe("v4.1 catalog data", () => {
  it("has 25 to 40 unique products, at least 5 per department and 3 per family", () => {
    assert.ok(CATALOG.length >= 25 && CATALOG.length <= 40);
    for (const field of ["key", "name", "description"]) assert.equal(new Set(CATALOG.map((p) => p[field])).size, CATALOG.length, field);
    const count = (field) => CATALOG.reduce((all, p) => ({ ...all, [p[field]]: (all[p[field]] || 0) + 1 }), {});
    for (const [name, n] of Object.entries(count("category"))) assert.ok(n >= 5, `${name}: ${n}`);
    for (const [name, n] of Object.entries(count("family"))) assert.ok(n >= 3, `${name}: ${n}`);
  });

  it("is complete, typed, marked as demo data and free of invented ratings or sales", () => {
    for (const p of CATALOG) {
      assert.ok(p.price > 0 && Number.isInteger(p.stock) && p.shortDescription && p.features.length >= 3 && p.tags.length >= 5, p.key);
      assert.ok(p.shortDescription.length <= 160 && p.demoSpecs, p.key);
      assert.deepEqual(Object.keys(cleanAttributes(p.family, p.attributes)).sort(), Object.keys(p.attributes).sort(), p.key);
      assert.ok(["weight_g", "size", "height_cm"].some((k) => p.attributes[k] !== undefined), p.key);
      for (const field of ["ratingAverage", "ratingCount", "soldCount", "viewCount"]) assert.equal(p[field], undefined);
      assert.equal(familyOf({ name: p.name }), p.family, `${p.name} is recognised without the family field`);
    }
  });
});

describe("v4.1 search", () => {
  it("Headphones under ₹3,000", () => {
    assert.deepEqual(keys(search("Headphones under ₹3,000")).sort(), ["commute-on-ear-headphones", "studio-wireless-headphones"]);
  });
  it("Compare wireless headphones with longer battery life", () => {
    const found = search("Compare wireless headphones with longer battery life");
    assert.deepEqual(keys(found), ["listening-room-headphones", "quiet-over-ear-headphones", "studio-wireless-headphones", "commute-on-ear-headphones"]);
    assert.equal(found.interpreted.compareIntent, true);
    assert.equal(found.results[0].matchReasons[0], "Battery life: 55 h");
  });
  it("Laptop sleeves suitable for a 15-inch laptop, best fit first", () => {
    const found = search("Laptop sleeves suitable for a 15-inch laptop");
    assert.deepEqual(keys(found), ["weatherproof-laptop-sleeve", "hard-shell-laptop-case"]);
    assert.equal(found.interpreted.maxPrice, null);
  });
  it("Insulated mugs for travelling", () => {
    assert.deepEqual(keys(search("Insulated mugs for travelling")), ["insulated-travel-tumbler", "double-wall-glass-mug"]);
  });
  it("Affordable backpacks for college students", () => {
    const found = keys(search("Affordable backpacks for college students"));
    assert.equal(found[0], "campus-backpack");
    assert.ok(found.every((k) => get(k).family === "backpacks"));
  });
  it("understands sizes, features, negation and typos", () => {
    assert.deepEqual(keys(search("earbuds without noise cancelling")).sort(), ["pocket-wireless-earbuds", "trackside-sport-earbuds"]);
    assert.deepEqual(keys(search("haedphones with noise cancelling")).sort(), ["listening-room-headphones", "quiet-over-ear-headphones"]);
    assert.deepEqual(keys(search("waterproof speaker")).sort(), ["outdoor-carry-speaker", "palm-bluetooth-speaker"]);
    assert.ok(keys(search("max 15-inch laptop sleeve under 2000")).includes("weatherproof-laptop-sleeve"));
    assert.equal(keys(search("lightweight sneakers"))[0], "knit-slip-on-sneakers");
    assert.ok(keys(search("backpak"))[0].endsWith("backpack"));
  });
  it("combines filters and stays quiet about values nobody lists", () => {
    assert.deepEqual(keys(search("", { family: "totes", maxPrice: 1500 })).length, 2);
    const plain = [{ id: "1", name: "Plain Headphones", category: "Electronics", price: 500, stock: 1 }];
    const found = searchProductsHybrid(plain, "headphones with noise cancelling");
    assert.equal(found.results.length, 1);
    assert.deepEqual(found.interpreted.notListed, ["noise_cancelling"]);
  });
  it("suggests the same family when the budget is too low", () => {
    const found = search("headphones under ₹500");
    assert.equal(found.results.length, 0);
    assert.ok(found.suggestions.every((s) => /Headphones/.test(s.name)));
  });
});

describe("v4.1 comparison", () => {
  it("lines up 2, 3 and 4 products of one family and marks differences", () => {
    const all = CATALOG.filter((p) => p.family === "headphones").map((p) => p.key);
    for (const n of [2, 3, 4]) {
      const m = compare(...all.slice(0, n));
      assert.equal(m.items.length, n);
      assert.equal(m.family, "headphones");
      assert.ok(m.rows.every((r) => r.cells.length === n));
    }
    const m = compare(...all);
    assert.equal(row(m, "battery_h").differs, true);
    assert.equal(row(m, "charging").differs, false);
    assert.deepEqual(row(m, "battery_h").bestIds, ["demo-listening-room-headphones"]);
    assert.deepEqual(row(m, "microphone").bestIds, []);
  });

  it("derives advantages from values and names them", () => {
    const m = compare("studio-wireless-headphones", "quiet-over-ear-headphones");
    const [studio, quiet] = m.items;
    assert.ok(quiet.pros.includes("Battery life: 40 h, 10 h more than the next"));
    assert.ok(quiet.pros.includes("Noise cancelling"));
    assert.ok(studio.cons.includes("No noise cancelling"));
    assert.ok(studio.pros.includes("Lowest price in this comparison"));
    assert.equal(studio.valueForMoney, "₹66.63 per hour of battery life");
    assert.ok(!m.items.some((i) => /\b(best|superior|winner)\b/i.test([...i.pros, ...i.cons, i.valueForMoney, m.summary].join(" "))));
  });

  it("shows missing values as not listed, without turning them into a drawback", () => {
    const m = compare("ceramic-pour-over-mug", "insulated-travel-tumbler", "double-wall-glass-mug");
    const hot = row(m, "keeps_hot_h");
    assert.equal(hot.cells[0].text, "Not listed");
    assert.ok(!m.items[0].cons.some((c) => /hot/i.test(c)));
    assert.deepEqual(m.priorities.find((p) => p.key === "keeps_hot_h").unknown, ["demo-ceramic-pour-over-mug"]);
  });

  it("follows the shopper's priorities", () => {
    const m = compare("studio-wireless-headphones", "quiet-over-ear-headphones", "listening-room-headphones");
    const top = (key) => Object.entries(m.priorities.find((p) => p.key === key).scores).sort((a, b) => b[1] - a[1])[0][0];
    assert.equal(top("price"), "demo-studio-wireless-headphones");
    assert.equal(top("battery_h"), "demo-listening-room-headphones");
    assert.equal(top("weight_g"), "demo-studio-wireless-headphones");
  });

  it("compares different families on shared values only", () => {
    const m = compare("campus-backpack", "everyday-canvas-tote");
    assert.equal(m.family, null);
    assert.deepEqual(m.rows.map((r) => r.key).sort(), ["capacity_l", "material", "size", "weight_g"]);
  });

  it("still compares products that only have free-text specifications", () => {
    const old = (id, name, price, specs) => ({ id, name, category: "Home", price, stock: 5, specs });
    const m = compare(old("a", "Old Mug", 100, { Material: "Ceramic" }), old("b", "Old Cup", 200, { Material: "Glass", Care: "Hand wash" }));
    assert.deepEqual(m.rows.map((r) => r.label), ["Material", "Care"]);
    assert.equal(m.rows[1].cells[0].text, "Not listed");
  });
});

describe("v4.1 recommendations and assistant", () => {
  it("offers the same family first, with a cheaper and a dearer alternative", () => {
    for (const target of catalog) {
      const found = rankSimilar(target, catalog.filter((p) => p !== target));
      const siblings = catalog.filter((p) => p !== target && p.family === target.family);
      assert.equal(found.length, 4, target.name);
      assert.equal(found.filter((p) => p.family === target.family).length, Math.min(4, siblings.length), target.name);
      for (const side of [(p) => p.price < target.price, (p) => p.price > target.price]) {
        if (siblings.some(side)) assert.ok(found.some((p) => p.family === target.family && side(p)), target.name);
      }
    }
    assert.ok(rankSimilar(get("studio-wireless-headphones"), catalog.filter((p) => p.catalogKey !== "studio-wireless-headphones")).some((p) => p.reason === "₹700 less"));
  });
  it("compares one product of each family the shopper names", () => {
    assert.deepEqual(pickForComparison("compare sneakers and canvas tote", catalog).map((p) => p.family).sort(), ["sneakers", "totes"]);
  });
});

describe("v4.1 seeding", { skip: !process.env.TEST_MONGO_URI }, () => {
  const uri = `${process.env.TEST_MONGO_URI}/shopwise_test_catalog_${crypto.randomBytes(4).toString("hex")}`;
  const images = (key) => [1, 2, 3].map((n) => ({ file: `${key}-${n}`, view: "studio", alt: `${key} ${n}`, widths: [480, 800, 1024], sha256: "x" }));
  let server;
  let base;
  let kept;

  before(async () => {
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET ||= crypto.randomBytes(32).toString("hex");
    process.env.MONGO_URI = uri;
    await mongoose.disconnect();
    await mongoose.connect(uri);
    await Product.syncIndexes();
    // As in production: an older product with its own price, stock, text, sales and an uploaded image.
    const { insertedId } = await mongoose.connection.db.collection("products").insertOne({
      name: "Studio Wireless Headphones", category: "Electronics", price: 1777, stock: 3, description: "Edited by the shop owner.",
      tags: ["mine"], features: ["Mine"], specs: { Connectivity: "Bluetooth" }, viewCount: 30, soldCount: 2, ratingAverage: 4.5, ratingCount: 2,
      image: "https://example.com/own.jpg", images: [{ url: "https://example.com/own.jpg", assetId: "cloudinary:shopwise-products/prod_1", isPrimary: true }]
    });
    kept = insertedId;
    await mongoose.connection.db.collection("products").insertOne({ name: "Shop Owner's Vase", category: "Home", price: 10, stock: 1 });
    await new Promise((resolve) => { server = createApp().listen(0, "127.0.0.1", resolve); });
    base = `http://127.0.0.1:${server.address().port}/api/products`;
  });
  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });

  const snapshot = async () => JSON.stringify(await mongoose.connection.db.collection("products").find().sort({ _id: 1 }).toArray());

  it("writes nothing without --apply", async () => {
    const start = await snapshot();
    const report = await syncCatalog({ includeIncomplete: true });
    assert.equal(report.inserted.length, 31);
    assert.equal(await snapshot(), start);
  });

  it("leaves out new products without all images unless asked", async () => {
    const mapping = { "campus-backpack": images("campus-backpack"), "roll-top-backpack": images("roll-top-backpack").slice(0, 2) };
    const report = await syncCatalog({ mapping });
    assert.ok(report.inserted.some((r) => r.key === "campus-backpack"));
    assert.ok(report.waitingForImages.includes("roll-top-backpack"));
    assert.equal(isComplete(CATALOG.find((p) => p.key === "roll-top-backpack"), mapping), false);
  });

  it("adds products, keeps what exists and changes nothing the second time", async () => {
    await syncCatalog({ apply: true, includeIncomplete: true, mapping: {} });
    assert.equal(await Product.countDocuments(), 33);
    const old = await Product.findById(kept).lean();
    assert.deepEqual(
      [old.price, old.stock, old.description, old.viewCount, old.soldCount, old.ratingAverage, old.image, old.tags[0], old.images.length, old.specs.Connectivity],
      [1777, 3, "Edited by the shop owner.", 30, 2, 4.5, "https://example.com/own.jpg", "mine", 1, "Bluetooth"]
    );
    assert.equal(old.attributes.battery_h, 30);
    assert.equal(old.demoSpecs, true);

    const start = await snapshot();
    const again = await syncCatalog({ apply: true, includeIncomplete: true, mapping: {} });
    assert.deepEqual([again.inserted.length, again.filled.length], [0, 0]);
    assert.equal(await snapshot(), start);
  });

  it("adds images later without touching uploads or changed values", async () => {
    await Product.updateOne({ catalogKey: "campus-backpack" }, { price: 1, stock: 0, "attributes.capacity_l": 21 });
    const mapping = { "campus-backpack": images("campus-backpack"), "studio-wireless-headphones": images("studio-wireless-headphones") };
    await syncCatalog({ apply: true, mapping });
    const bag = await Product.findOne({ catalogKey: "campus-backpack" }).lean();
    assert.deepEqual([bag.price, bag.stock, bag.attributes.capacity_l, bag.images.length, bag.image], [1, 0, 21, 3, "/images/products/campus-backpack/campus-backpack-1-800.webp"]);
    assert.equal((await Product.findById(kept).lean()).images.length, 1);
  });

  it("does not guess between two products with the same name", async () => {
    await Product.deleteOne({ catalogKey: "enamel-camp-mug" });
    await Product.create([1, 2].map((price) => ({ name: "Enamel Camp Mug", category: "Home", price })));
    assert.deepEqual((await syncCatalog({ apply: true, includeIncomplete: true })).conflicts, ["enamel-camp-mug"]);
  });

  it("the script refuses to write to another computer without the database name", () => {
    const script = fileURLToPath(new URL("../scripts/seedProducts.js", import.meta.url));
    const run = (...args) => spawnSync(process.execPath, [script, ...args], { env: { ...process.env, MONGO_URI: uri }, encoding: "utf8" });
    assert.match(run().stdout, /Report only, nothing written/);
    assert.notEqual(run("--aply").status, 0);
    const remote = spawnSync(process.execPath, [script, "--apply"], { env: { ...process.env, MONGO_URI: uri.replace("127.0.0.1", "localtest.me") }, encoding: "utf8", timeout: 20000 });
    assert.notEqual(remote.status, 0);
    assert.doesNotMatch(remote.stdout, /Written to/);
  });

  it("counts a view only when asked, and compares in the chosen order", async () => {
    await fetch(`${base}/${kept}`);
    assert.equal((await Product.findById(kept)).viewCount, 30);
    assert.equal((await fetch(`${base}/${kept}/view`, { method: "POST" })).status, 204);
    assert.equal((await Product.findById(kept)).viewCount, 31);
    const others = await Product.find({ family: "headphones", _id: { $ne: kept } }).sort({ _id: -1 });
    const productIds = [String(others[0]._id), String(kept), String(others[1]._id)];
    const res = await fetch(`${base}/compare`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productIds }) });
    assert.deepEqual((await res.json()).items.map((i) => i.id), productIds);
  });
});
