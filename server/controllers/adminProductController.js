import mongoose from "mongoose";
import { FAMILIES } from "../data/families.js";
import Product from "../models/Product.js";
import { recordAudit } from "../services/auditService.js";
import { stockRows } from "../services/inventoryService.js";
import {
  deleteProductRecord, duplicateProductRecord, PRODUCT_STATUSES, statusFields
} from "../services/productService.js";
import { contains, oneOf, pageParams, pagination, textParam } from "../services/queryHelpers.js";

const SORTS = {
  newest: { createdAt: -1 }, oldest: { createdAt: 1 }, name: { name: 1 }, "name-desc": { name: -1 },
  "price-low": { price: 1 }, "price-high": { price: -1 }, "stock-low": { stock: 1 }, "stock-high": { stock: -1 }, "best-selling": { soldCount: -1 }
};
const MAX_BULK = 100;
const statusFilter = (status) => (status === "active" ? { $nin: ["draft", "archived"] } : status);

export async function listAdminProducts(req, res) {
  const query = req.query || {};
  const paging = pageParams(query);
  const filter = {};
  const q = textParam(query.q);
  if (q) {
    const match = contains(q);
    filter.$or = ["name", "brand", "sku", "category", "tags", "variants.sku", "variants.name"].map((field) => ({ [field]: match }));
  }
  const category = textParam(query.category, 80);
  const brand = textParam(query.brand, 80);
  const family = textParam(query.family, 40);
  if (category) filter.category = category;
  if (brand) filter.brand = brand;
  if (family) filter.family = family;

  const stock = oneOf(query.stock, ["ok", "low", "out"]);
  if (stock) {
    const rows = await Product.aggregate([...stockRows({}), { $match: { state: stock } }, { $group: { _id: "$productId" } }]);
    filter._id = { $in: rows.map((r) => r._id) };
  }
  const status = oneOf(query.status, PRODUCT_STATUSES);
  const listed = status ? { ...filter, status: statusFilter(status) } : filter;
  const sort = SORTS[oneOf(query.sort, Object.keys(SORTS), "newest")];

  const [items, total, active, draft, archived] = await Promise.all([
    Product.find(listed).sort({ ...sort, _id: 1 }).collation({ locale: "en" }).skip(paging.skip).limit(paging.limit)
      .select("name brand category family colour price stock sku status image images variants soldCount lowStockThreshold createdAt updatedAt").lean(),
    Product.countDocuments(listed),
    ...PRODUCT_STATUSES.map((s) => Product.countDocuments({ ...filter, status: statusFilter(s) }))
  ]);
  res.json({
    items: items.map((p) => ({ ...p, status: p.status || "active" })),
    pagination: pagination(paging, total),
    counts: { all: active + draft + archived, active, draft, archived }
  });
}

/** What the product form and filters can offer. */
export async function productOptions(_req, res) {
  const names = async (field) => (await Product.distinct(field)).filter(Boolean).sort((a, b) => a.localeCompare(b));
  const [categories, brands, subcategories, colours] = await Promise.all(["category", "brand", "subcategory", "colour"].map(names));
  res.json({ categories, brands, subcategories, colours, families: Object.entries(FAMILIES).map(([key, family]) => ({ key, ...family })) });
}

async function findProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ message: "Invalid product identifier" });
    return null;
  }
  const product = await Product.findById(req.params.id).lean();
  if (!product) res.status(404).json({ message: "Product not found" });
  return product;
}

export async function getAdminProduct(req, res) {
  const product = await findProduct(req, res);
  if (product) res.json({ ...product, status: product.status || "active" });
}

export async function duplicateProduct(req, res) {
  const source = await findProduct(req, res);
  if (!source) return;
  const copy = await duplicateProductRecord(source, req.user);
  await recordAudit(req, { action: "product.duplicate", entityType: "product", entityId: copy._id, summary: `Duplicated ${source.name} as ${copy.name}` });
  res.status(201).json(copy);
}

const VERBS = { active: "Published", draft: "Unpublished", archived: "Archived" };

export async function setProductStatus(req, res) {
  const status = oneOf(req.body?.status, PRODUCT_STATUSES);
  if (!status) return res.status(400).json({ message: "Status must be active, draft or archived" });
  const before = await findProduct(req, res);
  if (!before) return;
  const product = await Product.findByIdAndUpdate(before._id, { $set: statusFields(status) }, { returnDocument: "after" });
  if (!product) return res.status(404).json({ message: "Product not found" });
  if ((before.status || "active") !== status) {
    await recordAudit(req, {
      action: "product.status", entityType: "product", entityId: product._id, summary: `${VERBS[status]} ${product.name}`,
      changes: { status: { from: before.status || "active", to: status } }
    });
  }
  res.json(product);
}

/** Applies one action to many products and reports on each, so a partial result is never hidden. */
export async function bulkProducts(req, res) {
  const { ids, action, value } = req.body || {};
  if (!Array.isArray(ids) || !ids.length || ids.length > MAX_BULK || ids.some((id) => typeof id !== "string" || !mongoose.isValidObjectId(id))) {
    return res.status(400).json({ message: `Select between 1 and ${MAX_BULK} products` });
  }
  const unique = [...new Set(ids)];
  let update;
  let summary;
  if (["active", "draft", "archived"].includes(action)) {
    update = { $set: statusFields(action) };
    summary = `${VERBS[action]} products`;
  } else if (action === "category") {
    const category = textParam(value, 81);
    if (!category || category.length > 80) return res.status(400).json({ message: "Enter a category of up to 80 characters" });
    update = { $set: { category } };
    summary = `Moved products to ${category}`;
  } else if (action !== "delete") {
    return res.status(400).json({ message: "Unknown bulk action" });
  }

  const done = [];
  const failed = [];
  const products = await Product.find({ _id: { $in: unique } }).select("name").lean();
  const names = new Map(products.map((p) => [String(p._id), p.name]));
  if (update) {
    await Product.updateMany({ _id: { $in: unique } }, update, { runValidators: true });
    for (const id of unique) (names.has(id) ? done : failed).push(names.has(id) ? id : { id, message: "Product not found" });
  } else {
    summary = "Deleted products";
    for (const id of unique) {
      const result = await deleteProductRecord(id);
      if (result.error) failed.push({ id, name: names.get(id), message: result.error });
      else done.push(id);
    }
  }
  if (done.length) {
    await recordAudit(req, {
      action: action === "delete" ? "product.delete" : "product.bulk", entityType: "product",
      summary: `${summary}: ${done.length}`, changes: { products: done.map((id) => names.get(id)) }
    });
  }
  res.json({ done, failed });
}

/** New order and descriptions of a product's images. The first one becomes the main image. */
export async function arrangeImages(req, res) {
  const list = req.body?.images;
  const product = mongoose.isValidObjectId(req.params.id) ? await Product.findById(req.params.id) : null;
  if (!product) return res.status(404).json({ message: "Product not found" });
  const byId = new Map(product.images.map((img) => [String(img._id), img]));
  const ids = Array.isArray(list) ? list.map((entry) => String(entry?.id)) : [];
  if (ids.length !== byId.size || new Set(ids).size !== ids.length || ids.some((id) => !byId.has(id))) {
    return res.status(409).json({ message: "The images changed meanwhile. Reload the product and try again" });
  }
  product.images = list.map(({ id, alt }, i) => {
    const image = byId.get(String(id)).toObject();
    const text = typeof alt === "string" ? alt.replace(/[<>]/g, "").trim().slice(0, 160) : image.alt;
    return { ...image, alt: text || product.name, isPrimary: i === 0 };
  });
  if (product.images.length) product.image = product.images[0].url;
  await product.save();
  await recordAudit(req, { action: "product.images", entityType: "product", entityId: product._id, summary: `Rearranged images of ${product.name}` });
  res.json(product);
}
