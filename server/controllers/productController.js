import mongoose from "mongoose";
import Product from "../models/Product.js";
import { FAMILIES } from "../data/families.js";
import { demoCatalog } from "../services/catalogSeed.js";
import { withFamily } from "../services/familyService.js";
import { compareProductsByIds } from "../services/comparisonService.js";
import { getSimilarProducts, rankSimilar } from "../services/recommendationService.js";
import { searchProductsHybrid } from "../services/searchService.js";

// Shown when no database is configured. Deployed sites, previews included, never show products whose
// images are not finished; only local runs do.
const deployed = process.env.VERCEL_ENV ? process.env.VERCEL_ENV !== "development" : process.env.NODE_ENV === "production";
export const demoProducts = demoCatalog({ includeIncomplete: !deployed });

function isSafeImageUrl(value) {
  if (value === "") return true;
  if (typeof value !== "string" || value.length > 500) return false;
  if (value.startsWith("/")) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function pickProductPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid product payload" };
  }

  const data = {};

  if (!partial || body.name !== undefined) {
    if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 160) {
      return { error: "Product name must be between 1 and 160 characters" };
    }
    data.name = body.name.trim();
  }

  if (!partial || body.category !== undefined) {
    if (typeof body.category !== "string" || !body.category.trim() || body.category.trim().length > 80) {
      return { error: "Product category must be between 1 and 80 characters" };
    }
    data.category = body.category.trim();
  }

  if (!partial || body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0 || price > 10_000_000) {
      return { error: "Product price must be a non-negative number" };
    }
    data.price = Math.round(price * 100) / 100;
  }

  if (!partial || body.stock !== undefined) {
    const stock = body.stock === undefined ? 0 : Number(body.stock);
    if (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000) {
      return { error: "Product stock must be a non-negative integer" };
    }
    data.stock = stock;
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string" || body.description.length > 2000) {
      return { error: "Product description must be a string up to 2000 characters" };
    }
    data.description = body.description.trim();
  }

  if (body.image !== undefined) {
    if (!isSafeImageUrl(body.image)) {
      return { error: "Product image must be a valid http(s) URL or relative path" };
    }
    data.image = body.image;
  }

  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags) || body.tags.length > 20 || body.tags.some((t) => typeof t !== "string" || t.length > 40)) {
      return { error: "Product tags must be an array of up to 20 short strings" };
    }
    data.tags = [...new Set(body.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))];
  }

  if (body.features !== undefined) {
    if (!Array.isArray(body.features) || body.features.length > 15 || body.features.some((f) => typeof f !== "string" || f.length > 160)) {
      return { error: "Product features must be an array of up to 15 strings" };
    }
    data.features = body.features.map((f) => f.trim()).filter(Boolean);
  }

  if (body.specs !== undefined) {
    if (!body.specs || typeof body.specs !== "object" || Array.isArray(body.specs)) {
      return { error: "Product specs must be a key-value object" };
    }
    const cleanSpecs = {};
    for (const [k, v] of Object.entries(body.specs).slice(0, 20)) {
      if (typeof k === "string" && typeof v === "string" && k.trim() && v.trim()) {
        cleanSpecs[k.trim().slice(0, 60)] = v.trim().slice(0, 160);
      }
    }
    data.specs = cleanSpecs;
  }

  if (partial && !Object.keys(data).length) {
    return { error: "No valid product fields provided for update" };
  }

  return { data };
}

export async function listProducts(_req, res) {
  if (mongoose.connection.readyState !== 1) return res.json(demoProducts.map(withFamily));
  res.json((await Product.find().sort({ createdAt: -1 })).map(withFamily));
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
      ? await Product.find().lean()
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
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(withFamily(product));
}

/** Counts a view. Separate from reading the product, so tests, previews and crawlers do not count. */
export async function countProductView(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid product identifier" });
  await Product.updateOne({ _id: req.params.id }, { $inc: { viewCount: 1 } }, { timestamps: false });
  res.status(204).end();
}

export async function createProduct(req, res) {
  const { data, error } = pickProductPayload(req.body, { partial: false });
  if (error) return res.status(400).json({ message: error });
  const product = await Product.create(data);
  res.status(201).json(product);
}

export async function updateProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid product identifier" });
  }
  const { data, error } = pickProductPayload(req.body, { partial: true });
  if (error) return res.status(400).json({ message: error });
  const product = await Product.findByIdAndUpdate(req.params.id, data, {
    returnDocument: "after",
    runValidators: true
  });
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(product);
}

export async function deleteProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid product identifier" });
  }
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json({ message: "Product deleted" });
}
