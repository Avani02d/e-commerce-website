import mongoose from "mongoose";

const productImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    alt: { type: String, default: "", trim: true, maxlength: 160 },
    assetId: { type: String, default: "", trim: true },
    isPrimary: { type: Boolean, default: false }
  },
  { _id: true }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    category: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    image: { type: String, default: "" },
    images: { type: [productImageSchema], default: [] },
    stock: { type: Number, default: 0, min: 0 },
    tags: { type: [String], default: [] },
    features: { type: [String], default: [] },
    specs: { type: Map, of: String, default: {} },
    viewCount: { type: Number, default: 0, min: 0 },
    soldCount: { type: Number, default: 0, min: 0 },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 }
  },
  { timestamps: true }
);

productSchema.index({ category: 1, createdAt: -1 });
productSchema.index({ price: 1, stock: -1 });
productSchema.index({ soldCount: -1, viewCount: -1 });
productSchema.index({ name: "text", description: "text", category: "text", tags: "text" });

export default mongoose.models.Product || mongoose.model("Product", productSchema);
