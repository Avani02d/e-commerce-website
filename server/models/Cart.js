import mongoose from "mongoose";

const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
        variant: { type: mongoose.Schema.Types.ObjectId, default: null },
        quantity: { type: Number, min: 1, default: 1 }
      }
    ]
  },
  // Overlapping changes are noticed instead of overwriting each other; cartRoutes.js repeats them.
  { timestamps: true, optimisticConcurrency: true }
);

export default mongoose.models.Cart || mongoose.model("Cart", cartSchema);
