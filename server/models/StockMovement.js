import mongoose from "mongoose";

/** One line per stock change. Names are copied, so the history survives edits and deletions. */
const stockMovementSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    productName: { type: String, required: true, trim: true, maxlength: 160 },
    variant: { type: mongoose.Schema.Types.ObjectId, default: null },
    variantName: { type: String, default: "", trim: true, maxlength: 80 },
    type: { type: String, enum: ["initial", "restock", "correction", "damage", "return", "edit", "order", "cancellation"], required: true },
    delta: { type: Number, required: true },
    stockBefore: { type: Number, required: true },
    stockAfter: { type: Number, required: true },
    note: { type: String, default: "", trim: true, maxlength: 240 },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    actorEmail: { type: String, default: "" },
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

stockMovementSchema.index({ createdAt: -1 });
stockMovementSchema.index({ product: 1, createdAt: -1 });

export default mongoose.models.StockMovement || mongoose.model("StockMovement", stockMovementSchema);
