/**
 * Creates the database indexes the code asks for. Vercel never does this by itself (see config/db.js).
 * Only adds: it never changes or removes an index, a collection or a document.
 *
 *   npm run indexes                                   report only
 *   npm run indexes -- --apply                        write to a database on this computer
 *   npm run indexes -- --apply --database=<name>      write to any other database
 */
import "dotenv/config";
import fs from "node:fs";
import mongoose from "mongoose";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const named = args.find((a) => a.startsWith("--database="))?.slice("--database=".length);
const unknown = args.filter((a) => a !== "--apply" && !a.startsWith("--database="));
if (unknown.length) throw new Error(`Unknown option: ${unknown.join(", ")}`);
if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");

const models = new URL("../models/", import.meta.url);
for (const file of fs.readdirSync(models).filter((f) => f.endsWith(".js"))) await import(new URL(file, models));

// Not connectDB(): outside Vercel that creates indexes on connecting, also for a report.
await mongoose.connect(process.env.MONGO_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 });
try {
  const { host, name } = mongoose.connection;
  const hosts = (mongoose.connection.getClient().options.hosts || []).map((h) => h.host);
  const local = hosts.length > 0 && hosts.every((h) => ["localhost", "127.0.0.1", "::1", "mongo"].includes(h));
  if (apply && !local && named !== name) throw new Error(`This is not a database on this computer. To write to it, add --database=${name}`);
  console.log(`${apply ? "Creating indexes in" : "Report only, nothing written:"} ${name} on ${host}`);
  let missing = 0;
  for (const model of Object.values(mongoose.models)) {
    const { toCreate } = await model.diffIndexes();
    missing += toCreate.length;
    for (const keys of toCreate) console.log(`  ${apply ? "create " : "missing"}  ${model.collection.name} ${JSON.stringify(keys)}`);
    if (apply && toCreate.length) await model.createIndexes();
  }
  console.log(`${missing} ${apply ? "created" : "missing"}`);
  if (!apply && missing) console.log("Add --apply to create them");
} finally {
  await mongoose.disconnect();
}
