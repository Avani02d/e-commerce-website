import mongoose from "mongoose";
import Product, { ON_SALE } from "../models/Product.js";
import Review from "../models/Review.js";
import User from "../models/User.js";
import { recordAudit } from "../services/auditService.js";
import { contains, oneOf, pageParams, pagination, textParam } from "../services/queryHelpers.js";
import {
  WAITING,
  derivePurchaseBadges,
  getRatingSummary,
  recalculateProductRating
} from "../services/reviewService.js";

function sanitizeReviewText(raw, maxLen) {
  if (typeof raw !== "string") return "";
  return raw.replace(/[<>]/g, "").trim().slice(0, maxLen);
}

function validateReviewPayload(body) {
  const rating = Number(body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: "Rating must be an integer between 1 and 5" };
  }
  const title = sanitizeReviewText(body?.title, 120);
  const text = sanitizeReviewText(body?.body, 2000);
  if (title.length < 2) {
    return { error: "Review title must be at least 2 characters" };
  }
  if (text.length < 5) {
    return { error: "Review content must be at least 5 characters" };
  }
  return { data: { rating, title, body: text } };
}

export async function listProductReviews(req, res) {
  const { productId } = req.params;
  if (!mongoose.isValidObjectId(productId)) {
    return res.status(400).json({ message: "Invalid product identifier" });
  }

  const sortParam = String(req.query?.sort || "newest");
  const sortMap = {
    newest: { createdAt: -1 },
    highest: { rating: -1, createdAt: -1 },
    lowest: { rating: 1, createdAt: -1 }
  };
  const sort = sortMap[sortParam] || sortMap.newest;

  const filter = { product: productId, status: "published" };
  if (req.query?.rating !== undefined && req.query.rating !== "" && req.query.rating !== "all") {
    const r = Number(req.query.rating);
    if (!Number.isInteger(r) || r < 1 || r > 5) {
      return res.status(400).json({ message: "Rating filter must be between 1 and 5" });
    }
    filter.rating = r;
  }

  const page = Math.max(1, Number.parseInt(String(req.query?.page || "1"), 10) || 1);
  const limit = Math.min(20, Math.max(1, Number.parseInt(String(req.query?.limit || "10"), 10) || 10));
  const skip = (page - 1) * limit;

  const [summary, reviews, totalFiltered] = await Promise.all([
    getRatingSummary(productId),
    Review.find(filter)
      .populate("user", "name")
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Review.countDocuments(filter)
  ]);

  res.json({
    summary,
    reviews: reviews.map((review) => ({
      id: review._id.toString(),
      product: review.product.toString(),
      user: { id: review.user?._id?.toString() || "", name: review.user?.name || "Customer" },
      rating: review.rating,
      title: review.title,
      body: review.body,
      verifiedPurchase: Boolean(review.verifiedPurchase),
      demoOrder: Boolean(review.demoOrder),
      createdAt: review.createdAt,
      updatedAt: review.updatedAt
    })),
    pagination: {
      page,
      limit,
      total: totalFiltered,
      totalPages: Math.max(1, Math.ceil(totalFiltered / limit))
    }
  });
}

export async function createReview(req, res) {
  const { productId } = req.params;
  if (!mongoose.isValidObjectId(productId)) {
    return res.status(400).json({ message: "Invalid product identifier" });
  }
  const productExists = await Product.exists({ _id: productId, ...ON_SALE });
  if (!productExists) return res.status(404).json({ message: "Product not found" });

  const { data, error } = validateReviewPayload(req.body);
  if (error) return res.status(400).json({ message: error });

  // Never trust client-supplied verifiedPurchase flags — derive strictly from server orders.
  const badges = await derivePurchaseBadges(req.user.id, productId);

  try {
    const review = await Review.create({
      user: req.user.id,
      product: productId,
      ...data,
      status: "published",
      verifiedPurchase: badges.verifiedPurchase,
      demoOrder: badges.demoOrder
    });
    const summary = await recalculateProductRating(productId);
    await review.populate("user", "name");
    res.status(201).json({
      review: {
        id: review._id.toString(),
        product: review.product.toString(),
        user: { id: review.user?._id?.toString() || req.user.id, name: review.user?.name || "Customer" },
        rating: review.rating,
        title: review.title,
        body: review.body,
        status: review.status,
        verifiedPurchase: review.verifiedPurchase,
        demoOrder: review.demoOrder,
        createdAt: review.createdAt,
        updatedAt: review.updatedAt
      },
      summary
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ message: "You have already reviewed this product" });
    }
    throw err;
  }
}

export async function updateReview(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid review identifier" });
  }
  const { data, error } = validateReviewPayload(req.body);
  if (error) return res.status(400).json({ message: error });

  const review = await Review.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id },
    // New words need a new look by an administrator.
    { $set: { ...data, moderatedAt: null, moderatedBy: null } },
    { returnDocument: "after", runValidators: true }
  ).populate("user", "name");

  if (!review) {
    return res.status(404).json({ message: "Review not found" });
  }

  const summary = await recalculateProductRating(review.product);
  res.json({
    review: {
      id: review._id.toString(),
      product: review.product.toString(),
      user: { id: review.user?._id?.toString() || req.user.id, name: review.user?.name || "Customer" },
      rating: review.rating,
      title: review.title,
      body: review.body,
      status: review.status,
      verifiedPurchase: review.verifiedPurchase,
      demoOrder: review.demoOrder,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt
    },
    summary
  });
}

export async function deleteReview(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid review identifier" });
  }

  const query = req.user.role === "admin"
    ? { _id: req.params.id }
    : { _id: req.params.id, user: req.user.id };

  const review = await Review.findOneAndDelete(query);
  if (!review) return res.status(404).json({ message: "Review not found" });

  const summary = await recalculateProductRating(review.product);
  if (review.user.toString() !== req.user.id) {
    await recordAudit(req, { action: "review.delete", entityType: "review", entityId: review._id, summary: `Deleted the review "${review.title}"` });
  }
  res.json({ deleted: true, summary });
}

export async function listMyReviews(req, res) {
  const reviews = await Review.find({ user: req.user.id })
    .populate("product", "name category price")
    .sort({ createdAt: -1 })
    .lean();

  res.json(
    reviews.map((r) => ({
      id: r._id.toString(),
      product: r.product ? { id: r.product._id.toString(), name: r.product.name, category: r.product.category } : null,
      rating: r.rating,
      title: r.title,
      body: r.body,
      status: r.status,
      verifiedPurchase: r.verifiedPurchase,
      demoOrder: r.demoOrder,
      createdAt: r.createdAt
    }))
  );
}

export async function listAllReviewsAdmin(_req, res) {
  const reviews = await Review.find()
    .populate("user", "name email")
    .populate("product", "name category")
    .sort({ createdAt: -1 })
    .lean();

  res.json(
    reviews.map((r) => ({
      id: r._id.toString(),
      user: r.user ? { id: r.user._id.toString(), name: r.user.name, email: r.user.email } : null,
      product: r.product ? { id: r.product._id.toString(), name: r.product.name, category: r.product.category } : null,
      rating: r.rating,
      title: r.title,
      body: r.body,
      status: r.status,
      verifiedPurchase: r.verifiedPurchase,
      demoOrder: r.demoOrder,
      createdAt: r.createdAt
    }))
  );
}

export async function moderateReview(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid review identifier" });
  }
  const allowed = ["published", "hidden", "flagged"];
  if (!allowed.includes(req.body?.status)) {
    return res.status(400).json({ message: "Status must be published, hidden, or flagged" });
  }

  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { $set: { status: req.body.status, moderatedAt: new Date(), moderatedBy: req.user.id } },
    { returnDocument: "after" }
  )
    .populate("user", "name email")
    .populate("product", "name category");

  if (!review) return res.status(404).json({ message: "Review not found" });

  if (review.product) await recalculateProductRating(review.product._id);
  await recordAudit(req, { action: "review.moderate", entityType: "review", entityId: review._id, summary: `Marked the review "${review.title}" as ${review.status}` });
  res.json({
    id: review._id.toString(),
    status: review.status,
    moderatedAt: review.moderatedAt,
    rating: review.rating,
    title: review.title,
    user: review.user ? { id: review.user._id.toString(), name: review.user.name, email: review.user.email } : null,
    product: review.product ? { id: review.product._id.toString(), name: review.product.name } : null
  });
}

const REVIEW_STATUSES = ["published", "hidden", "flagged"];
const REVIEW_SORTS = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, lowest: { rating: 1, createdAt: -1 }, highest: { rating: -1, createdAt: -1 } };

export async function listAdminReviews(req, res) {
  const query = req.query || {};
  const paging = pageParams(query);
  const and = [];
  const rating = Number(oneOf(query.rating, ["1", "2", "3", "4", "5"], "0"));
  if (rating) and.push({ rating });
  const q = textParam(query.q);
  if (q) {
    const [users, products] = await Promise.all([
      User.find({ $or: [{ name: contains(q) }, { email: contains(q) }] }).select("_id").limit(500).lean(),
      Product.find({ name: contains(q) }).select("_id").limit(500).lean()
    ]);
    and.push({ $or: [{ title: contains(q) }, { body: contains(q) }, { user: { $in: users.map((u) => u._id) } }, { product: { $in: products.map((p) => p._id) } }] });
  }
  const views = { all: {}, waiting: WAITING, ...Object.fromEntries(REVIEW_STATUSES.map((status) => [status, { status }])) };
  const where = (view) => ({ $and: [{}, ...and, views[view]] });
  const view = oneOf(query.view, Object.keys(views), "all");
  const [items, total, ...counts] = await Promise.all([
    Review.find(where(view)).populate("user", "name email").populate("product", "name")
      .sort(REVIEW_SORTS[oneOf(query.sort, Object.keys(REVIEW_SORTS), "newest")]).skip(paging.skip).limit(paging.limit).lean(),
    Review.countDocuments(where(view)),
    ...Object.keys(views).map((key) => Review.countDocuments(where(key)))
  ]);
  res.json({
    items: items.map(({ _id, ...r }) => ({ ...r, id: String(_id) })),
    pagination: pagination(paging, total),
    counts: Object.fromEntries(Object.keys(views).map((key, i) => [key, counts[i]]))
  });
}

export async function bulkReviews(req, res) {
  const { ids, action } = req.body || {};
  if (!Array.isArray(ids) || !ids.length || ids.length > 100 || ids.some((id) => typeof id !== "string" || !mongoose.isValidObjectId(id))) {
    return res.status(400).json({ message: "Select between 1 and 100 reviews" });
  }
  if (![...REVIEW_STATUSES, "delete"].includes(action)) return res.status(400).json({ message: "Unknown bulk action" });
  const filter = { _id: { $in: ids } };
  const products = await Review.distinct("product", filter);
  const count = action === "delete"
    ? (await Review.deleteMany(filter)).deletedCount
    : (await Review.updateMany(filter, { $set: { status: action, moderatedAt: new Date(), moderatedBy: req.user.id } })).matchedCount;
  for (const product of products) await recalculateProductRating(product);
  if (count) {
    const what = count === 1 ? "1 review" : `${count} reviews`;
    await recordAudit(req, {
      action: action === "delete" ? "review.delete" : "review.moderate", entityType: "review",
      summary: action === "delete" ? `Deleted ${what}` : `Marked ${what} as ${action}`
    });
  }
  res.json({ count });
}
