import mongoose from "mongoose";

const productImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    alt: { type: String, default: "", trim: true, maxlength: 160 },
    assetId: { type: String, default: "", trim: true },
    isPrimary: { type: Boolean, default: false },
    // Sizes that exist beside `url`, for example [480, 800, 1024]. Empty for uploads and older images.
    widths: { type: [Number], default: undefined }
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
    // Catalog fields. All optional, so products made before v4.1.0 and in the admin area stay valid.
    catalogKey: { type: String, trim: true },
    family: { type: String, trim: true },
    subcategory: { type: String, trim: true },
    brand: { type: String, trim: true },
    shortDescription: { type: String, trim: true, maxlength: 160 },
    colour: { type: String, trim: true },
    variantGroup: { type: String, trim: true },
    // Typed values such as { battery_h: 30, microphone: true }. Labels and units: data/families.js
    attributes: { type: mongoose.Schema.Types.Mixed },
    demoSpecs: { type: Boolean },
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
productSchema.index({ family: 1, price: 1 });
productSchema.index({ catalogKey: 1 }, { unique: true, partialFilterExpression: { catalogKey: { $type: "string" } } });
productSchema.index({ name: "text", description: "text", category: "text", tags: "text" });

export default mongoose.models.Product || mongoose.model("Product", productSchema);
