/**
 * Gives an account that is already registered access to the admin area. Changes only the role of that one account.
 *
 *   npm run make:admin -- user@example.com                                     a database on this computer
 *   npm run make:admin -- user@example.com --database=<name>                   anywhere else: report only
 *   npm run make:admin -- user@example.com --database=<name> --apply           anywhere else: write
 *
 * Needs "find" and "update" on the collection users, nothing more.
 */
import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/User.js";

const args = process.argv.slice(2);
const email = args.find((a) => !a.startsWith("--"))?.toLowerCase().trim();
const named = args.find((a) => a.startsWith("--database="))?.slice("--database=".length);
const unknown = args.filter((a) => a.startsWith("--") && a !== "--apply" && !a.startsWith("--database="));
if (unknown.length) throw new Error(`Unknown option: ${unknown.join(", ")}`);
if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");

if (!email) {
  console.error("Usage: npm run make:admin -- user@example.com");
  process.exitCode = 1;
} else {
  // Not connectDB(): outside Vercel that also creates indexes.
  await mongoose.connect(process.env.MONGO_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 });
  try {
    const { name } = mongoose.connection;
    const hosts = (mongoose.connection.getClient().options.hosts || []).map((h) => h.host);
    const local = hosts.length > 0 && hosts.every((h) => ["localhost", "127.0.0.1", "::1", "mongo"].includes(h));
    if ((named || !local) && named !== name) throw new Error(`This is the database "${name}". To use it, add --database=${name}. Nothing was changed`);
    // Naming the database asks for the careful way, also on this computer.
    const apply = args.includes("--apply") || !named;
    const count = async () => `${await User.countDocuments()} accounts, ${await User.countDocuments({ role: "admin" })} administrators`;
    const found = await User.findOne({ email }).select("email role createdAt");
    console.log(`${name}: ${await count()}`);
    if (!found) {
      console.error(`No user found for ${email}. Nothing was changed`);
      process.exitCode = 1;
    } else if (found.role === "admin") {
      console.log(`${found.email} is an administrator already. Nothing was changed`);
    } else if (!apply) {
      console.log(`Report only: ${found.email}, registered ${found.createdAt?.toISOString()}, would become an administrator`);
    } else {
      const { modifiedCount } = await User.updateOne({ _id: found._id, role: "user" }, { $set: { role: "admin" } });
      if (modifiedCount !== 1) throw new Error("The account changed in the meantime. Nothing was written");
      console.log(`Admin access granted to ${found.email}`);
      console.log(`${name}: ${await count()}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}
