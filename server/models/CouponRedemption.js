import mongoose from "mongoose";

const couponRedemptionSchema = new mongoose.Schema(
  {
    coupon: { type: mongoose.Schema.Types.ObjectId, ref: "Coupon", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
    discountAmount: { type: Number, required: true, min: 0 }, // paise
    status: { type: String, enum: ["reserved", "redeemed", "released"], default: "reserved" }
  },
  { timestamps: true }
);

couponRedemptionSchema.index({ coupon: 1, user: 1, status: 1 });

export default mongoose.models.CouponRedemption || mongoose.model("CouponRedemption", couponRedemptionSchema);
