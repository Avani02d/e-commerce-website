import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Product from "../models/Product.js";

const products = [
  {
    name: "Cloud Knit Sneakers",
    category: "Footwear",
    price: 2499,
    stock: 12,
    description: "Lightweight everyday sneakers with a soft knit upper.",
    tags: ["sneakers", "shoes", "walking", "everyday", "college", "comfortable", "knit"],
    features: ["Breathable knit upper", "Lightweight cushioned sole", "Everyday casual design"],
    specs: { Material: "Knit fabric", Fit: "Regular", Use: "Daily wear & commuting" }
  },
  {
    name: "Everyday Canvas Tote",
    category: "Accessories",
    price: 1299,
    stock: 24,
    description: "A durable carryall for commutes, errands, and weekends.",
    tags: ["tote", "bag", "canvas", "college", "student", "commute", "carryall", "gift"],
    features: ["Heavyweight canvas body", "Spacious main compartment", "Reinforced shoulder straps"],
    specs: { Material: "Cotton canvas", Capacity: "Everyday essentials & notebook", Care: "Spot clean" }
  },
  {
    name: "Minimal Desk Lamp",
    category: "Home",
    price: 1899,
    stock: 8,
    description: "Warm, focused light for calm and productive spaces.",
    tags: ["lamp", "desk", "light", "study", "office", "wfh", "reading", "minimal", "gift"],
    features: ["Focused warm illumination", "Compact desk footprint", "Minimal matte finish"],
    specs: { Placement: "Desk / bedside", Style: "Minimalist", Use: "Study & WFH" }
  },
  {
    name: "Studio Wireless Headphones",
    category: "Electronics",
    price: 1999,
    stock: 14,
    description: "Over-ear wireless headphones designed for focused studying and work-from-home calls.",
    tags: ["headphones", "wireless", "audio", "study", "studying", "wfh", "college", "student", "music"],
    features: ["Wireless Bluetooth connectivity", "Over-ear cushioned fit", "Built-in microphone for calls"],
    specs: { Type: "Over-ear wireless", Connectivity: "Bluetooth", Use: "Studying, calls & music" }
  },
  {
    name: "Compact Laptop Sleeve",
    category: "Accessories",
    price: 899,
    stock: 18,
    description: "Slim padded sleeve to protect laptops during college commutes and travel.",
    tags: ["laptop", "sleeve", "case", "college", "student", "work", "wfh", "commute", "affordable"],
    features: ["Padded protective lining", "Slim backpack-friendly profile", "Zippered closure"],
    specs: { Material: "Woven polyester", Protection: "Padded interior", Use: "College & remote work" }
  },
  {
    name: "Ceramic Pour-Over Mug",
    category: "Home",
    price: 699,
    stock: 20,
    description: "Hand-finished matte ceramic mug suited for desks, slow mornings, and thoughtful gifts.",
    tags: ["mug", "ceramic", "coffee", "tea", "gift", "affordable", "desk", "home", "minimal"],
    features: ["Matte ceramic glaze", "Comfortable handle", "Gift-ready minimalist style"],
    specs: { Material: "Ceramic", Finish: "Matte", Use: "Coffee, tea & gifting" }
  }
];

await connectDB();
if (mongoose.connection.readyState !== 1) {
  await mongoose.disconnect();
  throw new Error("MONGO_URI is required to seed products");
}

let inserted = 0;
let enriched = 0;

for (const product of products) {
  const existing = await Product.findOne({ name: product.name });
  if (!existing) {
    await Product.create(product);
    inserted += 1;
  } else {
    // Non-destructively enrich missing metadata only; never overwrite stock, price, or edits.
    let changed = false;
    if (!existing.tags?.length && product.tags?.length) {
      existing.tags = product.tags;
      changed = true;
    }
    if (!existing.features?.length && product.features?.length) {
      existing.features = product.features;
      changed = true;
    }
    if ((!existing.specs || existing.specs.size === 0) && product.specs) {
      existing.specs = product.specs;
      changed = true;
    }
    if (changed) {
      await existing.save();
      enriched += 1;
    }
  }
}

console.log(`Seed complete: ${inserted} inserted, ${enriched} enriched, ${products.length - inserted - enriched} unchanged (total ${products.length} catalog seeds checked)`);
await mongoose.disconnect();
