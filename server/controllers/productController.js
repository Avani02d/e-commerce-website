import mongoose from "mongoose";
import Product, { ON_SALE } from "../models/Product.js";
import { FAMILIES } from "../data/families.js";
import { demoCatalog } from "../services/catalogSeed.js";
import { diffFields, recordAudit } from "../services/auditService.js";
import { createProductRecord, deleteProductRecord, readProduct, takenSku, updateProductRecord } from "../services/productService.js";
import { withFamily } from "../services/familyService.js";
import { compareProductsByIds } from "../services/comparisonService.js";
import { getSimilarProducts, rankSimilar } from "../services/recommendationService.js";
import { searchProductsHybrid } from "../services/searchService.js";

// Shown when no database is configured. Deployed sites, previews included, never show products whose
// images are not finished; only local runs do.
const deployed = process.env.VERCEL_ENV ? process.env.VERCEL_ENV !== "development" : process.env.NODE_ENV === "production";
export const demoProducts = demoCatalog({ includeIncomplete: !deployed });

export async function listProducts(_req, res) {
  if (mongoose.connection.readyState !== 1) return res.json(demoProducts.map(withFamily));
  res.json((await Product.find(ON_SALE).sort({ createdAt: -1 })).map(withFamily));
}

export async function searchProducts(req, res) {
  const q = typeof req.query?.q === "string" ? req.query.q.slice(0, 200) : "";
  const category = typeof req.query?.category === "string" ? req.query.category.slice(0, 80) : undefined;
  const minPrice = req.query?.minPrice !== undefined && req.query.minPrice !== "" ? Number(req.query.minPrice) : NaN;
  const maxPrice = req.query?.maxPrice !== undefined && req.query.maxPrice !== "" ? Number(req.query.maxPrice) : NaN;
  const inStockOnly = req.query?.inStock === "true";
  const family = typeof req.query?.family === "string" && Object.hasOwn(FAMILIES, req.query.family) ? req.query.family : undefined;

  const catalog =
    mongoose.connection.readyState === 1
      ? await Product.find(ON_SALE).lean()
      : demoProducts;

  const outcome = searchProductsHybrid(catalog, q, {
    category,
    minPrice: Number.isFinite(minPrice) && minPrice >= 0 ? minPrice : undefined,
    maxPrice: Number.isFinite(maxPrice) && maxPrice >= 0 ? maxPrice : undefined,
    inStockOnly,
    family
  });

  res.json({
    ...outcome,
    results: outcome.results.map(({ product, score, matchReasons }) => ({
      ...withFamily(product),
      id: product.id || product._id?.toString(),
      score,
      matchReasons
    }))
  });
}

export async function compareProducts(req, res) {
  const { productIds } = req.body || {};
  const result = await compareProductsByIds(productIds, { demoProducts });
  if (result.error) {
    return res.status(result.status || 400).json({ message: result.error });
  }
  res.json(result.data);
}

export async function similarProducts(req, res) {
  if (mongoose.connection.readyState !== 1) {
    const target = demoProducts.find((item) => item.id === req.params.id);
    return res.json(target ? rankSimilar(target, demoProducts.filter((item) => item !== target), 4) : []);
  }
  if (!mongoose.isValidObjectId(req.params.id)) return res.json([]);
  const items = await getSimilarProducts(req.params.id, 4);
  res.json(items);
}

export async function getProduct(req, res) {
  if (mongoose.connection.readyState !== 1 || !mongoose.isValidObjectId(req.params.id)) {
    const product = demoProducts.find((item) => item.id === req.params.id);
    return product ? res.json(withFamily(product)) : res.status(404).json({ message: "Product not found" });
  }
  const product = await Product.findOne({ _id: req.params.id, ...ON_SALE });
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(withFamily(product));
}

/** Counts a view. Separate from reading the product, so tests, previews and crawlers do not count. */
export async function countProductView(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid product identifier" });
  await Product.updateOne({ _id: req.params.id }, { $inc: { viewCount: 1 } }, { timestamps: false });
  res.status(204).end();
}

const AUDITED = ["name", "category", "price", "stock", "status", "brand", "family", "sku", "lowStockThreshold"];

export async function createProduct(req, res) {
  const { data, error, errors } = readProduct(req.body);
  if (error) return res.status(400).json({ message: error, errors });
  const sku = await takenSku(data);
  if (sku) return res.status(409).json({ message: `The SKU ${sku} is already in use`, errors: { sku: `${sku} is already in use` } });
  const product = await createProductRecord(data, req.user);
  await recordAudit(req, { action: "product.create", entityType: "product", entityId: product._id, summary: `Added ${product.name}` });
  res.status(201).json(product);
}

export async function updateProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid product identifier" });
  }
  const current = await Product.findById(req.params.id).lean();
  if (!current) return res.status(404).json({ message: "Product not found" });
  const { data, error, errors } = readProduct(req.body, { partial: true, current });
  if (error) return res.status(400).json({ message: error, errors });
  const sku = await takenSku(data, current._id);
  if (sku) return res.status(409).json({ message: `The SKU ${sku} is already in use`, errors: { sku: `${sku} is already in use` } });
  const result = await updateProductRecord(req.params.id, data, req.user);
  if (result.error) return res.status(result.status).json({ message: result.error });
  const { product, before } = result;
  await recordAudit(req, {
    action: "product.update", entityType: "product", entityId: product._id, summary: `Edited ${product.name}`,
    changes: { fields: Object.keys(data).filter((key) => key !== "archivedAt"), ...diffFields(before, product.toObject(), AUDITED) }
  });
  res.json(product);
}

export async function deleteProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid product identifier" });
  }
  const { product, error, status } = await deleteProductRecord(req.params.id);
  if (error) return res.status(status).json({ message: error });
  await recordAudit(req, { action: "product.delete", entityType: "product", entityId: product._id, summary: `Deleted ${product.name}` });
  res.json({ message: "Product deleted" });
}
