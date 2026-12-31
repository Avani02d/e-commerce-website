/**
 * Counts the records of every collection and adds a fingerprint of their contents. Only reads.
 * Two equal lines mean the same records, down to the last field. Shows no personal data.
 *
 *   npm --prefix server run -s counts                         the database in MONGO_URI
 *   npm --prefix server run -s counts -- --save=before.json   also keep the answer
 *   npm --prefix server run -s counts -- --compare=before.json
 */
import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

const args = process.argv.slice(2);
const option = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const unknown = args.filter((a) => !/^--(save|compare)=./.test(a));
if (unknown.length) throw new Error(`Unknown option: ${unknown.join(", ")}`);
if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");
// npm runs this in server/, but file names are meant from where the command was typed.
const file = (name) => path.resolve(process.env.INIT_CWD || process.cwd(), name);
const before = option("compare") && JSON.parse(fs.readFileSync(file(option("compare")), "utf8"));

const { EJSON } = mongoose.mongo.BSON;
const hash = (text) => crypto.createHash("sha256").update(text).digest("hex");
// What a release must not change in products, apart from adding new ones and filling in empty fields.
const KEPT = ["name", "description", "category", "price", "stock", "image", "ratingAverage", "ratingCount", "soldCount"];

await mongoose.connect(process.env.MONGO_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 });
let changed = 0;
try {
  const { db, name } = mongoose.connection;
  const now = { collections: {}, products: {} };
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name);
  for (const collection of names.filter((n) => !n.startsWith("system.")).sort()) {
    const all = crypto.createHash("sha256");
    let count = 0;
    for await (const doc of db.collection(collection).find().sort({ _id: 1 })) {
      count += 1;
      all.update(EJSON.stringify(doc, { relaxed: false }));
      if (collection === "products") now.products[doc._id] = { name: doc.name, stock: doc.stock, kept: hash(JSON.stringify(KEPT.map((key) => doc[key] ?? null))) };
    }
    now.collections[collection] = { count, print: all.digest("hex").slice(0, 16) };
  }
  console.log(`${name}: ${names.length} collections. Only read, nothing written`);
  for (const [collection, { count, print }] of Object.entries(now.collections)) {
    const old = before?.collections[collection];
    const note = !before ? "" : !old ? "new" : old.print === print ? "same" : `different, was ${old.count}`;
    if (note.startsWith("different")) changed += 1;
    console.log(`  ${collection.padEnd(22)}${String(count).padStart(7)}  ${print}  ${note}`.trimEnd());
  }
  console.log(`  stock in all products: ${Object.values(now.products).reduce((sum, p) => sum + (p.stock || 0), 0)}`);
  if (before) {
    for (const collection of Object.keys(before.collections).filter((c) => !now.collections[c])) {
      changed += 1;
      console.log(`  ${collection}: missing now, had ${before.collections[collection].count}`);
    }
    const old = Object.entries(before.products);
    const lost = old.filter(([id]) => !now.products[id]);
    const altered = old.filter(([id, p]) => now.products[id] && now.products[id].kept !== p.kept);
    console.log(`  earlier products: ${old.length - lost.length - altered.length} kept price, stock and text, ${altered.length} changed, ${lost.length} missing`);
    for (const [, p] of [...altered, ...lost]) console.log(`    ${p.name}`);
  }
  if (option("save")) {
    fs.writeFileSync(file(option("save")), JSON.stringify(now, null, 2));
    console.log(`Saved to ${option("save")}`);
  }
} finally {
  await mongoose.disconnect();
}
if (changed) console.log(`${changed} collections differ`);
