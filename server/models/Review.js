import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, enum: ["published", "hidden", "flagged"], default: "published" },
    // Reviews are published at once. Until an administrator has looked at one, moderatedAt is null.
    moderatedAt: { type: Date, default: null },
    moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    verifiedPurchase: { type: Boolean, default: false },
    demoOrder: { type: Boolean, default: false }
  },
  { timestamps: true }
);

reviewSchema.index({ user: 1, product: 1 }, { unique: true });
reviewSchema.index({ product: 1, status: 1, createdAt: -1 });
reviewSchema.index({ moderatedAt: 1, createdAt: -1 });
reviewSchema.index({ product: 1, status: 1, rating: -1 });

export default mongoose.models.Review || mongoose.model("Review", reviewSchema);
