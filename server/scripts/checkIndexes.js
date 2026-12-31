/**
 * Looks at the indexes before createIndexes.js runs. Only reads: this file contains no command that writes,
 * and it works with a user that may only read. Shows counts and field names, never the contents of a record.
 *
 *   node server/scripts/checkIndexes.js --database=<name>
 *
 * Lists what exists, what the code still needs, and what would stand in the way: an index with the same
 * fields but other options, or records that a unique index would refuse.
 */
import "dotenv/config";
import fs from "node:fs";
import { isDeepStrictEqual } from "node:util";
import mongoose from "mongoose";

const args = process.argv.slice(2);
const wanted = args.find((a) => a.startsWith("--database="))?.slice("--database=".length);
if (!wanted || args.length !== 1) throw new Error("Use: node server/scripts/checkIndexes.js --database=<name>");
if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");

const models = new URL("../models/", import.meta.url);
for (const file of fs.readdirSync(models).filter((f) => f.endsWith(".js"))) await import(new URL(file, models));

const RULES = ["unique", "sparse", "expireAfterSeconds", "partialFilterExpression"];
const rules = (index) => Object.fromEntries(RULES.filter((r) => index[r] !== undefined && index[r] !== false).map((r) => [r, index[r]]));
const describe = (index) => Object.entries(rules(index)).map(([r, v]) => (v === true ? r : `${r}=${JSON.stringify(v)}`)).join(", ");
const isText = (keys) => Object.values(keys).includes("text");
// A text index is stored under other key names; a collection can have only one.
const sameKeys = (index, keys) => (isText(keys) ? Boolean(index.textIndexVersion) : JSON.stringify(index.key) === JSON.stringify(keys));

/** How many groups of records share a value that must be unique. */
async function duplicates(collection, keys, options) {
  const fields = Object.keys(keys);
  const covered = options.partialFilterExpression || (options.sparse ? { $or: fields.map((f) => ({ [f]: { $exists: true } })) } : {});
  const [found] = await collection.aggregate([
    { $match: covered },
    { $group: { _id: fields.map((f) => ({ $ifNull: [`$${f}`, null] })), n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
    { $count: "groups" }
  ]).toArray();
  return found?.groups || 0;
}

await mongoose.connect(process.env.MONGO_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 });
let missing = 0;
let problems = 0;
try {
  const { db, name } = mongoose.connection;
  if (name !== wanted) throw new Error(`The address names the database "${name}", not "${wanted}". Nothing was checked`);
  const present = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
  console.log(`${name}: only read, nothing written`);
  const all = Object.values(mongoose.models).sort((a, b) => a.collection.name.localeCompare(b.collection.name));
  for (const model of all) {
    const collection = db.collection(model.collection.name);
    const exists = present.has(collection.collectionName);
    const existing = exists ? await collection.indexes() : [];
    console.log(`\n${collection.collectionName} (${exists ? `${await collection.countDocuments()} records` : "no collection yet"})`);
    const used = new Set(["_id_"]);
    const lines = [];
    for (const [keys, options] of model.schema.indexes()) {
      const text = `${JSON.stringify(keys)}${describe(options) ? ` ${describe(options)}` : ""}`;
      const match = existing.find((index) => sameKeys(index, keys));
      if (match) used.add(match.name);
      if (match && isDeepStrictEqual(rules(match), rules(options))) { lines.push(`  exists    ${text}`); continue; }
      if (match) { problems += 1; lines.push(`  CONFLICT  ${text}: exists as ${match.name} with "${describe(match) || "no rules"}"`); continue; }
      missing += 1;
      const twice = options.unique && exists ? await duplicates(collection, keys, options) : 0;
      if (twice) problems += 1;
      lines.push(`  MISSING   ${text}${options.unique ? (twice ? `: ${twice} VALUES ARE USED TWICE` : ": no duplicates") : ""}`);
    }
    for (const index of existing.filter((i) => !used.has(i.name))) lines.push(`  other     ${index.name}: not from this version, stays`);
    console.log(lines.join("\n"));
  }
  console.log(`\n${missing} missing, ${problems} problems`);
} finally {
  await mongoose.disconnect();
}
if (problems) process.exitCode = 1;
