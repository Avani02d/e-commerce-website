/**
 * Adds the finished catalog products that are not in the database yet. It can only insert: products that are
 * already there are never changed, so a user with "read" and "insert on products" is enough.
 *
 *   node server/scripts/addProducts.js --database=<name>                                        report only
 *   node server/scripts/addProducts.js --database=<name> --apply --expect=11 --save=added.json  write
 *
 * Writes only if exactly the expected number is new. The file lists what was added, for undoProducts.js.
 */
import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import mongoose from "mongoose";
import { CATALOG } from "../data/catalog.js";
import Product from "../models/Product.js";
import { demoCatalog } from "../services/catalogSeed.js";

const args = process.argv.slice(2);
const option = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const apply = args.includes("--apply");
const unknown = args.filter((a) => a !== "--apply" && !/^--(database|expect|save)=./.test(a));
if (unknown.length) throw new Error(`Unknown option: ${unknown.join(", ")}`);
if (!option("database")) throw new Error("Add --database=<name>");
if (apply && (!option("expect") || !option("save"))) throw new Error("--apply also needs --expect=<number> and --save=<file>");
if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");

const { EJSON } = mongoose.mongo.BSON;
const print = (doc) => crypto.createHash("sha256").update(EJSON.stringify(doc, { relaxed: false })).digest("hex");
const readAll = async () => new Map((await Product.collection.find().toArray()).map((doc) => [String(doc._id), { name: doc.name, print: print(doc) }]));

await mongoose.connect(process.env.MONGO_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 });
try {
  const { name } = mongoose.connection;
  if (name !== option("database")) throw new Error(`The address names the database "${name}". Nothing was done`);
  const unique = (await Product.collection.indexes()).some((i) => i.unique && JSON.stringify(i.key) === '{"catalogKey":1}');
  if (!unique) throw new Error("The unique index on catalogKey is missing. Nothing was done");

  const finished = new Map(demoCatalog({ includeIncomplete: false }).map(({ id, ...doc }) => [doc.catalogKey, doc]));
  const before = await readAll();
  const plan = { present: [], waiting: [], conflict: [], added: [] };
  for (const item of CATALOG) {
    const same = await Product.collection.find({ $or: [{ catalogKey: item.key }, { name: item.name }] }, { projection: { name: 1, catalogKey: 1 } }).toArray();
    if (same.length > 1 || (same[0]?.catalogKey && same[0].catalogKey !== item.key)) plan.conflict.push(item);
    else if (same.length && (item.existing || finished.has(item.key))) plan.present.push(item);
    else if (same.length) plan.conflict.push(item);
    else if (item.existing || !finished.has(item.key)) plan.waiting.push(item);
    else plan.added.push(finished.get(item.key));
  }
  const docs = plan.added.map((doc) => new Product(doc));
  for (const doc of docs) await doc.validate();

  console.log(`${name}: ${apply ? "checked before writing" : "report only, nothing written"}`);
  for (const doc of docs) console.log(`  new       ${doc.name.padEnd(28)}${doc.category.padEnd(13)}Rs ${String(doc.price).padStart(5)}  stock ${String(doc.stock).padStart(3)}  ${doc.images.length} images`);
  for (const item of plan.present) console.log(`  present   ${item.name}: not changed`);
  for (const item of plan.waiting) console.log(`  left out  ${item.name}`);
  for (const item of plan.conflict) console.log(`  CONFLICT  ${item.name}`);
  console.log(`  stock to add: ${docs.reduce((sum, doc) => sum + doc.stock, 0)}`);
  console.log(`${docs.length} new, ${plan.present.length} present, ${plan.waiting.length} left out, ${plan.conflict.length} conflicts`);
  if (plan.conflict.length) process.exitCode = 1;

  if (apply) {
    if (plan.conflict.length || docs.length !== Number(option("expect"))) throw new Error(`Expected ${option("expect")} new products and no conflicts. Nothing was written`);
    // Saved first, so that an interrupted run can be undone too. "wx" never overwrites an earlier list.
    fs.writeFileSync(option("save"), JSON.stringify(docs.map((doc) => ({ id: doc.id, key: doc.catalogKey, name: doc.name, stock: doc.stock })), null, 2), { flag: "wx" });
    await Product.insertMany(docs);
    const after = await readAll();
    const altered = [...before].filter(([id, doc]) => after.get(id)?.print !== doc.print);
    console.log(`Written: ${docs.filter((doc) => after.has(doc.id)).length} added, ${after.size} products now`);
    console.log(`Earlier products: ${before.size - altered.length} of ${before.size} identical in every field`);
    for (const [, doc] of altered) console.log(`  differs, for example through a visit or sale just now: ${doc.name}`);
    console.log(`List saved to ${option("save")}`);
  }
} finally {
  await mongoose.disconnect();
}
