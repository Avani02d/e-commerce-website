import mongoose from "mongoose";
import Product, { ON_SALE } from "../models/Product.js";
import ProductView from "../models/ProductView.js";
import { getRecommendationsForUser } from "../services/recommendationService.js";

export async function getRecommendations(req, res) {
  if (mongoose.connection.readyState !== 1) {
    return res.json({ strategy: "offline", recommendedForYou: [], recentlyViewed: [], popular: [], youMayAlsoLike: [] });
  }
  const rawRecent = typeof req.query?.recentIds === "string" ? req.query.recentIds : "";
  const recentIds = rawRecent
    .split(",")
    .map((id) => id.trim())
    .filter((id) => mongoose.isValidObjectId(id))
    .slice(0, 8);

  const data = await getRecommendationsForUser({
    userId: req.user?.id || null,
    recentIds,
    limit: 4
  });
  res.json(data);
}

export async function recordProductView(req, res) {
  const { productId } = req.body || {};
  if (typeof productId !== "string" || !mongoose.isValidObjectId(productId)) {
    return res.status(400).json({ message: "A valid productId is required" });
  }
  const exists = await Product.exists({ _id: productId, ...ON_SALE });
  if (!exists) return res.status(404).json({ message: "Product not found" });

  await ProductView.findOneAndUpdate(
    { user: req.user.id, product: productId },
    { $set: { viewedAt: new Date() } },
    { upsert: true }
  );
  res.status(204).end();
}

export async function getRecentViews(req, res) {
  const views = await ProductView.find({ user: req.user.id })
    .sort({ viewedAt: -1 })
    .limit(8)
    .populate({ path: "product", match: ON_SALE })
    .lean();

  const items = views
    .filter((v) => v.product)
    .map((v) => ({
      ...v.product,
      id: v.product._id.toString(),
      viewedAt: v.viewedAt
    }));
  res.json(items);
}

export async function clearRecentViews(req, res) {
  await ProductView.deleteMany({ user: req.user.id });
  res.json({ cleared: true });
}
