import mongoose from "mongoose";

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 32 },
    description: { type: String, trim: true, maxlength: 240, default: "" },
    discountType: { type: String, enum: ["percentage", "fixed"], required: true },
    // Percentage: integer/decimal 1..100. Fixed: integer minor units (paise).
    value: { type: Number, required: true, min: 1 },
    minOrderAmount: { type: Number, default: 0, min: 0 }, // paise
    maxDiscountAmount: { type: Number, default: null, min: 0 }, // paise (null = uncapped)
    startsAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
    totalUsageLimit: { type: Number, default: null, min: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
    perUserUsageLimit: { type: Number, default: 1, min: 1 },
    applicableCategories: { type: [String], default: [] },
    applicableProducts: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }], default: [] }
  },
  { timestamps: true }
);

couponSchema.index({ isActive: 1, expiresAt: 1 });

export default mongoose.models.Coupon || mongoose.model("Coupon", couponSchema);
