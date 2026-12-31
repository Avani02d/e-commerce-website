import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    product: { type: String, required: true },
    variant: { type: String, default: null },
    variantName: { type: String, trim: true, maxlength: 80, default: "" },
    sku: { type: String, trim: true, maxlength: 40, default: "" },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const shippingAddressSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    line1: { type: String, required: true, trim: true, maxlength: 200 },
    line2: { type: String, trim: true, maxlength: 200, default: "" },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, trim: true, maxlength: 100, default: "" },
    postalCode: { type: String, required: true, trim: true, maxlength: 20 },
    country: { type: String, trim: true, maxlength: 80, default: "India" }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 }, // paise
    couponCode: { type: String, uppercase: true, trim: true, default: null },
    couponId: { type: mongoose.Schema.Types.ObjectId, ref: "Coupon", default: null },
    total: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["pending", "paid", "shipped", "delivered", "cancelled"],
      default: "pending"
    },
    shippingAddress: { type: shippingAddressSchema, required: true },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "pending", "paid", "failed", "refund_pending", "refunded"],
      default: "unpaid"
    },
    paymentMethod: {
      type: String,
      enum: ["cod", "online", "mock", "razorpay", "razorpay_test"],
      default: "cod"
    },
    paymentAmount: { type: Number, min: 0 },
    currency: { type: String, default: "INR", uppercase: true, trim: true },
    razorpayOrderId: { type: String, sparse: true, index: true },
    razorpayPaymentId: { type: String, sparse: true, unique: true },
    paidAt: { type: Date },
    refundedAt: { type: Date },
    reservationExpiresAt: { type: Date, index: true },
    processedWebhookEvents: { type: [String], default: [], select: false }
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ user: 1, paymentStatus: 1 });

export default mongoose.models.Order || mongoose.model("Order", orderSchema);
