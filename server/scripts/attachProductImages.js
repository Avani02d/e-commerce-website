import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Product from "../models/Product.js";

/**
 * Safe, idempotent migration script that attaches the bundled AI-generated WebP images
 * ONLY to image-related fields (`image`, `images`) for the 6 seeded Shopwise+ products.
 * Never alters `_id`, `price`, `stock`, `reviews`, `orders`, or custom uploaded photos.
 */
const PRODUCT_IMAGES = {
  "Cloud Knit Sneakers": [
    { url: "/images/products/cloud-knit-sneakers-1.webp", alt: "Cloud Knit Sneakers — studio hero view", assetId: "static:cloud-knit-sneakers-1", isPrimary: true },
    { url: "/images/products/cloud-knit-sneakers-2.webp", alt: "Cloud Knit Sneakers — knit texture and terracotta heel detail", assetId: "static:cloud-knit-sneakers-2", isPrimary: false }
  ],
  "Everyday Canvas Tote": [
    { url: "/images/products/everyday-canvas-tote-1.webp", alt: "Everyday Canvas Tote — studio hero view", assetId: "static:everyday-canvas-tote-1", isPrimary: true },
    { url: "/images/products/everyday-canvas-tote-2.webp", alt: "Everyday Canvas Tote — oak bench lifestyle view", assetId: "static:everyday-canvas-tote-2", isPrimary: false }
  ],
  "Minimal Desk Lamp": [
    { url: "/images/products/minimal-desk-lamp-1.webp", alt: "Minimal Desk Lamp — studio hero view", assetId: "static:minimal-desk-lamp-1", isPrimary: true },
    { url: "/images/products/minimal-desk-lamp-2.webp", alt: "Minimal Desk Lamp — study desk lifestyle view", assetId: "static:minimal-desk-lamp-2", isPrimary: false }
  ],
  "Studio Wireless Headphones": [
    { url: "/images/products/studio-wireless-headphones-1.webp", alt: "Studio Wireless Headphones — studio hero view", assetId: "static:studio-wireless-headphones-1", isPrimary: true },
    { url: "/images/products/studio-wireless-headphones-2.webp", alt: "Studio Wireless Headphones — ear cushion and accent detail", assetId: "static:studio-wireless-headphones-2", isPrimary: false }
  ],
  "Compact Laptop Sleeve": [
    { url: "/images/products/compact-laptop-sleeve-1.webp", alt: "Compact Laptop Sleeve — studio hero view", assetId: "static:compact-laptop-sleeve-1", isPrimary: true },
    { url: "/images/products/compact-laptop-sleeve-2.webp", alt: "Compact Laptop Sleeve — padded lining and pull tab detail", assetId: "static:compact-laptop-sleeve-2", isPrimary: false }
  ],
  "Ceramic Pour-Over Mug": [
    { url: "/images/products/ceramic-pour-over-mug-1.webp", alt: "Ceramic Pour-Over Mug — studio hero view", assetId: "static:ceramic-pour-over-mug-1", isPrimary: true },
    { url: "/images/products/ceramic-pour-over-mug-2.webp", alt: "Ceramic Pour-Over Mug — speckled matte glaze close-up", assetId: "static:ceramic-pour-over-mug-2", isPrimary: false }
  ]
};

await connectDB();
if (mongoose.connection.readyState !== 1) {
  await mongoose.disconnect();
  throw new Error("MONGO_URI is required to attach product images");
}

let updated = 0;
let skipped = 0;

for (const [name, images] of Object.entries(PRODUCT_IMAGES)) {
  const product = await Product.findOne({ name });
  if (!product) {
    skipped += 1;
    continue;
  }
  const hasCustomUpload = product.images?.some(
    (img) => img.assetId && !String(img.assetId).startsWith("static:")
  );
  if (hasCustomUpload) {
    skipped += 1;
    continue;
  }
  const alreadyMatches =
    product.image === images[0].url &&
    product.images?.length === images.length &&
    product.images.every((img, idx) => img.url === images[idx].url);
  if (alreadyMatches) {
    skipped += 1;
    continue;
  }
  product.image = images[0].url;
  product.images = images;
  await product.save();
  updated += 1;
}

console.log(`Image migration complete: ${updated} updated, ${skipped} skipped (no prices, stock, IDs, or orders modified)`);
await mongoose.disconnect();
