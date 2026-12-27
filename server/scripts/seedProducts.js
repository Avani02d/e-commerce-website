/**
 * Adds missing catalog products and fills empty fields. Never changes a price, stock level, name,
 * description, uploaded image, review or order, and never deletes.
 *
 *   npm run seed:products                      report only
 *   npm run seed:products -- --apply           write to a database on this computer
 *
 * A database anywhere else also needs its name:  --apply --database=<name>
 * There, products without all their images are always left out.
 */
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Product from "../models/Product.js";
import { syncCatalog } from "../services/catalogSeed.js";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const named = args.find((a) => a.startsWith("--database="))?.slice("--database=".length);
const unknown = args.filter((a) => a !== "--apply" && !a.startsWith("--database="));
if (unknown.length) throw new Error(`Unknown option: ${unknown.join(", ")}`);

await connectDB();
if (mongoose.connection.readyState !== 1) throw new Error("MONGO_URI is required to seed products");
try {
  const { host, name } = mongoose.connection;
  const hosts = [...(mongoose.connection.getClient().options.hosts || [])].map((h) => h.host);
  const local = hosts.length > 0 && hosts.every((h) => ["localhost", "127.0.0.1", "::1", "mongo"].includes(h));
  if (apply && !local && named !== name) {
    throw new Error(`This is not a database on this computer. To write to it, add --database=${name}`);
  }
  if (apply) await Product.createIndexes();
  const report = await syncCatalog({ apply, includeIncomplete: local });
  console.log(`${apply ? "Written to" : "Report only, nothing written:"} ${name} on ${host}`);
  for (const { key, id } of report.inserted) console.log(`  new      ${key}${id ? ` (${id})` : ""}`);
  for (const { key, fields } of report.filled) console.log(`  filled   ${key}: ${fields.join(", ")}`);
  for (const key of report.waitingForImages) console.log(`  waiting  ${key}: images are missing`);
  for (const key of report.conflicts) console.log(`  conflict ${key}: more than one product has this name. Nothing changed`);
  console.log(`${report.inserted.length} new, ${report.filled.length} filled, ${report.unchanged.length} unchanged, ${report.waitingForImages.length} waiting, ${report.conflicts.length} conflicts`);
  if (!apply) console.log("Add --apply to write these changes");
} finally {
  await mongoose.disconnect();
}
