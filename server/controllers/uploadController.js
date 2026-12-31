import mongoose from "mongoose";
import Product from "../models/Product.js";
import { recordAudit } from "../services/auditService.js";
import { deleteUnusedImage } from "../services/productService.js";
import {
  getImageStorageMode,
  MAX_IMAGE_BYTES,
  saveProductImage
} from "../services/imageStorageService.js";

const MAX_IMAGES_PER_PRODUCT = 8;

function sanitizeAlt(raw, fallback) {
  if (typeof raw !== "string") return fallback.slice(0, 160);
  // Headers only carry plain ASCII, so the client sends the text URL-encoded.
  let text = raw;
  try {
    text = decodeURIComponent(raw);
  } catch {
    // Not encoded: use it as it came.
  }
  const cleaned = text.replace(/[<>]/g, "").trim().slice(0, 160);
  return cleaned || fallback.slice(0, 160);
}

export function getUploadStatus(_req, res) {
  let mode = "disabled";
  try {
    mode = getImageStorageMode();
  } catch {
    mode = "disabled";
  }
  res.json({
    mode,
    maxBytes: MAX_IMAGE_BYTES,
    maxImagesPerProduct: MAX_IMAGES_PER_PRODUCT,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"]
  });
}

export async function uploadProductImage(req, res) {
  if (!mongoose.isValidObjectId(req.params.productId)) {
    return res.status(400).json({ message: "Invalid product identifier" });
  }
  const product = await Product.findById(req.params.productId);
  if (!product) {
    return res.status(404).json({ message: "Product not found" });
  }
  if ((product.images?.length || 0) >= MAX_IMAGES_PER_PRODUCT) {
    return res.status(409).json({ message: `A product can have at most ${MAX_IMAGES_PER_PRODUCT} images.` });
  }

  let saved;
  try {
    saved = await saveProductImage(req.body);
  } catch (error) {
    return res.status(error.statusCode || 400).json({ message: error.message });
  }

  const wantsPrimary = req.headers["x-image-primary"] === "true" || !product.images?.length;
  const alt = sanitizeAlt(req.headers["x-image-alt"], product.name);

  if (wantsPrimary && Array.isArray(product.images)) {
    for (const img of product.images) img.isPrimary = false;
  }

  product.images.push({
    url: saved.url,
    alt,
    assetId: saved.assetId,
    isPrimary: wantsPrimary
  });

  if (wantsPrimary || !product.image) {
    product.image = saved.url;
  }

  await product.save();
  await recordAudit(req, { action: "product.images", entityType: "product", entityId: product._id, summary: `Added an image to ${product.name}` });
  res.status(201).json({
    product,
    uploaded: product.images[product.images.length - 1]
  });
}

export async function setPrimaryProductImage(req, res) {
  if (!mongoose.isValidObjectId(req.params.productId) || !mongoose.isValidObjectId(req.params.imageId)) {
    return res.status(400).json({ message: "Invalid product or image identifier" });
  }
  const product = await Product.findById(req.params.productId);
  if (!product) return res.status(404).json({ message: "Product not found" });

  const target = product.images.id(req.params.imageId);
  if (!target) return res.status(404).json({ message: "Image not found" });

  for (const img of product.images) {
    img.isPrimary = img._id.toString() === req.params.imageId;
  }
  product.image = target.url;
  await product.save();
  res.json(product);
}

export async function deleteProductImage(req, res) {
  if (!mongoose.isValidObjectId(req.params.productId) || !mongoose.isValidObjectId(req.params.imageId)) {
    return res.status(400).json({ message: "Invalid product or image identifier" });
  }
  const product = await Product.findById(req.params.productId);
  if (!product) return res.status(404).json({ message: "Product not found" });

  const target = product.images.id(req.params.imageId);
  if (!target) return res.status(404).json({ message: "Image not found" });

  const wasPrimary = Boolean(target.isPrimary);
  const assetId = target.assetId;
  const removedUrl = target.url;

  target.deleteOne();

  if (product.images.length > 0 && (wasPrimary || !product.images.some((img) => img.isPrimary))) {
    product.images[0].isPrimary = true;
    product.image = product.images[0].url;
  } else if (product.images.length === 0 && product.image === removedUrl) {
    product.image = "";
  }

  await product.save();
  await deleteUnusedImage(assetId);
  await recordAudit(req, { action: "product.images", entityType: "product", entityId: product._id, summary: `Removed an image from ${product.name}` });

  res.json(product);
}
