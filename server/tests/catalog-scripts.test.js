import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { CATALOG } from "../data/catalog.js";
import Product from "../models/Product.js";
import User from "../models/User.js";

const name = `shopwise_scripts_test_${process.pid}`;
const uri = `${process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017"}/${name}`;
const file = path.join(os.tmpdir(), `${name}.json`);
const run = (script, ...args) => spawnSync(process.execPath, [fileURLToPath(new URL(`../scripts/${script}`, import.meta.url)), ...args], { env: { ...process.env, MONGO_URI: uri }, encoding: "utf8", timeout: 20000 });
const add = (...args) => run("addProducts.js", `--database=${name}`, ...args);
const undo = (...args) => run("undoProducts.js", `--database=${name}`, `--file=${file}`, ...args);

describe("Adding the finished catalog products and undoing it", () => {
  const products = () => Product.collection.find().sort({ _id: 1 }).toArray();
  let old;

  before(async () => {
    await mongoose.connect(uri, { autoIndex: false, autoCreate: false });
    await mongoose.connection.dropDatabase();
    // As v4.0.0 wrote them, with a price and stock that differ from the catalog.
    await Product.collection.insertMany(CATALOG.filter((p) => p.existing).map((p, i) => ({ name: p.name, category: p.category, price: 100 + i, stock: i, soldCount: 0 })));
    old = await products();
  });
  after(async () => {
    fs.rmSync(file, { force: true });
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it("refuses without the unique index, with another database name or an unexpected number", async () => {
    assert.match(add().stderr, /unique index on catalogKey is missing/);
    await Product.createIndexes();
    assert.match(run("addProducts.js", "--database=another").stderr, /Nothing was done/);
    assert.match(add("--apply", "--expect=12", `--save=${file}`).stderr, /Nothing was written/);
    assert.match(add("--apply").stderr, /also needs/);
    assert.deepEqual(await products(), old);
    assert.ok(!fs.existsSync(file));
  });

  it("reports, adds exactly 11 once and leaves the earlier products as they are", async () => {
    assert.match(add().stdout, /report only[\s\S]*11 new, 6 present, 15 left out, 0 conflicts/);
    assert.deepEqual(await products(), old, "a report writes nothing");
    const written = add("--apply", "--expect=11", `--save=${file}`);
    assert.equal(written.status, 0, written.stderr);
    assert.match(written.stdout, /11 added, 17 products now[\s\S]*6 of 6 identical/);
    const now = await products();
    assert.deepEqual(now.slice(0, 6), old);
    assert.ok(now.slice(6).every((p) => p.images.length === 3 && p.catalogKey && p.status === "active"));
    assert.match(add().stdout, /0 new, 17 present, 15 left out/);
    assert.match(add("--apply", "--expect=11", `--save=${file}.2`).stderr, /Nothing was written/);
    assert.equal(await Product.countDocuments(), 17);
  });

  it("undoes only unused products from its own list", async () => {
    const [ordered, sold] = JSON.parse(fs.readFileSync(file, "utf8"));
    await mongoose.connection.db.collection("orders").insertOne({ items: [{ product: ordered.id }] });
    await Product.updateOne({ _id: sold.id }, { $inc: { stock: -1 } });
    const report = undo();
    assert.equal(report.status, 1);
    assert.match(report.stdout, /9 can be removed, 2 kept, 17 products now/);
    assert.equal(await Product.countDocuments(), 17);
    assert.match(undo("--apply").stdout, /9 removed, 2 kept, 8 products left/);
    await mongoose.connection.db.collection("orders").deleteMany({});
    await Product.updateOne({ _id: sold.id }, { $inc: { stock: 1 } });
    assert.match(undo("--apply").stdout, /2 removed, 0 kept, 6 products left/);
    assert.deepEqual(await products(), old);
  });

  it("makes exactly one registered account an administrator, and only in the named database", async () => {
    await User.create([{ name: "Owner", email: "owner@example.test", password: "x".repeat(60) }, { name: "Customer", email: "customer@example.test", password: "x".repeat(60) }]);
    const all = () => User.find().select("+password").sort({ email: 1 }).lean();
    const start = await all();
    const promote = (...args) => run("promoteAdmin.js", ...args);
    assert.match(promote("owner@example.test", `--database=${name}`).stdout, /2 accounts, 0 administrators\s+Report only/);
    assert.match(promote("owner@example.test", "--database=another", "--apply").stderr, /Nothing was changed/);
    assert.equal(promote("nobody@example.test", `--database=${name}`, "--apply").status, 1);
    assert.deepEqual(await all(), start);
    assert.match(promote("Owner@Example.test", `--database=${name}`, "--apply").stdout, /Admin access granted[\s\S]*2 accounts, 1 administrators/);
    const [customer, owner] = await all();
    assert.deepEqual(customer, start[0]);
    assert.deepEqual({ ...owner, role: "user", updatedAt: start[1].updatedAt }, start[1], "only the role and the date of the change");
    assert.match(promote("owner@example.test", `--database=${name}`, "--apply").stdout, /already. Nothing was changed/);
    await User.deleteMany({});
  });
});
