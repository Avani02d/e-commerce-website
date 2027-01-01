/**
 * Removes the products that addProducts.js added, using the list it saved. Touches nothing else.
 * A product that was ordered, put into a cart, reviewed, used in a coupon or changed in stock stays.
 *
 *   node server/scripts/undoProducts.js --database=<name> --file=added.json           report only
 *   node server/scripts/undoProducts.js --database=<name> --file=added.json --apply   remove
 */
import "dotenv/config";
import fs from "node:fs";
import mongoose from "mongoose";

const args = process.argv.slice(2);
const option = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const apply = args.includes("--apply");
const unknown = args.filter((a) => a !== "--apply" && !/^--(database|file)=./.test(a));
if (unknown.length) throw new Error(`Unknown option: ${unknown.join(", ")}`);
if (!option("database") || !option("file")) throw new Error("Add --database=<name> and --file=<list>");
if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");
const list = JSON.parse(fs.readFileSync(option("file"), "utf8"));

await mongoose.connect(process.env.MONGO_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 });
try {
  const { db, name } = mongoose.connection;
  if (name !== option("database")) throw new Error(`The address names the database "${name}". Nothing was done`);
  console.log(`${name}: ${apply ? "removing" : "report only, nothing removed"}`);
  let removed = 0;
  let kept = 0;
  for (const { id, key, name: title, stock } of list) {
    const _id = new mongoose.Types.ObjectId(id);
    const either = { $in: [_id, id] };
    const places = { orders: "items.product", carts: "items.product", reviews: "product", stockmovements: "product", coupons: "applicableProducts" };
    const used = [];
    for (const [collection, field] of Object.entries(places)) if (await db.collection(collection).countDocuments({ [field]: either }, { limit: 1 })) used.push(collection);
    // Sold or edited in the meantime: then this no longer matches, also if it happens right now.
    const untouched = { _id, catalogKey: key, stock, soldCount: 0 };
    const found = await db.collection("products").findOne({ _id });
    if (!found) { console.log(`  gone     ${title}`); continue; }
    const free = !used.length && (apply ? (await db.collection("products").deleteOne(untouched)).deletedCount : await db.collection("products").countDocuments(untouched));
    if (free) { removed += 1; console.log(`  ${apply ? "removed" : "can go"}  ${title}`); } else { kept += 1; console.log(`  KEPT     ${title}: ${used.length ? `used in ${used.join(", ")}` : "stock, sales or key changed"}`); }
  }
  console.log(`${removed} ${apply ? "removed" : "can be removed"}, ${kept} kept, ${await db.collection("products").countDocuments()} products ${apply ? "left" : "now"}`);
  if (kept) process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
