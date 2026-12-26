import mongoose from "mongoose";

const productViewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    viewedAt: { type: Date, default: Date.now }
  },
  { timestamps: false }
);

productViewSchema.index({ user: 1, product: 1 }, { unique: true });
productViewSchema.index({ user: 1, viewedAt: -1 });

export default mongoose.models.ProductView || mongoose.model("ProductView", productViewSchema);
