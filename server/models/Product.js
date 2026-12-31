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

/** A buyable option of a product, for example a colour or size. Each has its own price and stock. */
const variantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    colour: { type: String, default: "", trim: true, maxlength: 40 },
    size: { type: String, default: "", trim: true, maxlength: 40 },
    sku: { type: String, default: "", trim: true, uppercase: true, maxlength: 40 },
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, default: 0, min: 0 }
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
    sku: { type: String, trim: true, uppercase: true, maxlength: 40 },
    // With variants, `price` is the lowest variant price and `stock` the sum of variant stock.
    // Only inventoryService and productService write these, so the numbers always agree.
    variants: { type: [variantSchema], default: [] },
    // Products saved before this field existed have none and count as active.
    status: { type: String, enum: ["active", "draft", "archived"], default: "active" },
    archivedAt: { type: Date, default: null },
    lowStockThreshold: { type: Number, default: null, min: 0 },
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

productSchema.index({ status: 1, createdAt: -1 });
productSchema.index({ sku: 1 }, { sparse: true });
productSchema.index({ "variants.sku": 1 }, { sparse: true });

/** What shoppers may see and buy. Every storefront query uses this. */
export const ON_SALE = Object.freeze({ status: { $nin: ["draft", "archived"] } });

export default mongoose.models.Product || mongoose.model("Product", productSchema);
