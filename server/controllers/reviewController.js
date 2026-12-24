import mongoose from "mongoose";
import Product from "../models/Product.js";
import Review from "../models/Review.js";
import {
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
  const productExists = await Product.exists({ _id: productId });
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
    { $set: data },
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
    { $set: { status: req.body.status } },
    { returnDocument: "after" }
  )
    .populate("user", "name email")
    .populate("product", "name category");

  if (!review) return res.status(404).json({ message: "Review not found" });

  await recalculateProductRating(review.product._id || review.product);
  res.json({
    id: review._id.toString(),
    status: review.status,
    rating: review.rating,
    title: review.title,
    user: review.user ? { id: review.user._id.toString(), name: review.user.name, email: review.user.email } : null,
    product: review.product ? { id: review.product._id.toString(), name: review.product.name } : null
  });
}
