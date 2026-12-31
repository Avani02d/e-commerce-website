import mongoose from "mongoose";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Review from "../models/Review.js";

/** Reviews an administrator should look at: nobody has yet, or one was flagged. */
export const WAITING = Object.freeze({ $or: [{ moderatedAt: null }, { status: "flagged" }] });

/**
 * Derives purchase badges strictly from persisted orders owned by the user.
 * - Genuine verifiedPurchase requires a real captured Razorpay order (paid/shipped/delivered).
 * - Simulated COD orders receive a separate demoOrder flag so demo orders are never misrepresented
 *   as verified real-money purchases.
 */
export async function derivePurchaseBadges(userId, productId) {
  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(productId)) {
    return { verifiedPurchase: false, demoOrder: false };
  }

  const productIdStr = String(productId);

  const [verified, demo] = await Promise.all([
    Order.exists({
      user: userId,
      paymentMethod: "razorpay",
      paymentStatus: "paid",
      status: { $in: ["paid", "shipped", "delivered"] },
      "items.product": productIdStr
    }),
    Order.exists({
      user: userId,
      paymentMethod: { $in: ["cod", "mock"] },
      status: { $ne: "cancelled" },
      "items.product": productIdStr
    })
  ]);

  return {
    verifiedPurchase: Boolean(verified),
    demoOrder: !verified && Boolean(demo)
  };
}

export async function recalculateProductRating(productId) {
  if (!mongoose.isValidObjectId(productId)) return { ratingAverage: 0, ratingCount: 0 };

  const objectId = new mongoose.Types.ObjectId(String(productId));
  const stats = await Review.aggregate([
    { $match: { product: objectId, status: "published" } },
    {
      $group: {
        _id: "$product",
        avg: { $avg: "$rating" },
        count: { $sum: 1 }
      }
    }
  ]);

  const ratingCount = stats[0]?.count || 0;
  const ratingAverage = ratingCount ? Math.round(stats[0].avg * 100) / 100 : 0;

  await Product.findByIdAndUpdate(objectId, { $set: { ratingAverage, ratingCount } });
  return { ratingAverage, ratingCount };
}

export async function getRatingSummary(productId) {
  if (!mongoose.isValidObjectId(productId)) {
    return { average: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
  }
  const objectId = new mongoose.Types.ObjectId(String(productId));
  const buckets = await Review.aggregate([
    { $match: { product: objectId, status: "published" } },
    { $group: { _id: "$rating", count: { $sum: 1 } } }
  ]);

  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let total = 0;
  let sum = 0;
  for (const bucket of buckets) {
    if (bucket._id >= 1 && bucket._id <= 5) {
      distribution[bucket._id] = bucket.count;
      total += bucket.count;
      sum += bucket._id * bucket.count;
    }
  }

  return {
    average: total ? Math.round((sum / total) * 100) / 100 : 0,
    count: total,
    distribution
  };
}
