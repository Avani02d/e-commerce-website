import mongoose from "mongoose";
import Product from "../models/Product.js";

export const demoProducts = [
  { id: "demo-1", name: "Cloud Knit Sneakers", category: "Footwear", price: 2499, stock: 12 },
  { id: "demo-2", name: "Everyday Canvas Tote", category: "Accessories", price: 1299, stock: 24 },
  { id: "demo-3", name: "Minimal Desk Lamp", category: "Home", price: 1899, stock: 8 }
];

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

  if (partial && !Object.keys(data).length) {
    return { error: "No valid product fields provided for update" };
  }

  return { data };
}

export async function listProducts(_req, res) {
  if (mongoose.connection.readyState !== 1) return res.json(demoProducts);
  res.json(await Product.find().sort({ createdAt: -1 }));
}

export async function getProduct(req, res) {
  if (mongoose.connection.readyState !== 1 || !mongoose.isValidObjectId(req.params.id)) {
    const product = demoProducts.find((item) => item.id === req.params.id);
    return product ? res.json(product) : res.status(404).json({ message: "Product not found" });
  }
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(product);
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
