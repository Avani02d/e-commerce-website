import mongoose from "mongoose";
import Cart from "../models/Cart.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import ProductView from "../models/ProductView.js";
import Review from "../models/Review.js";
import { FAMILIES } from "../data/families.js";
import { cleanAttributes } from "./familyService.js";
import { deleteStoredImage } from "./imageStorageService.js";
import { adjustStock, findVariant, MAX_STOCK, recordMovements } from "./inventoryService.js";

export const PRODUCT_STATUSES = ["active", "draft", "archived"];
export const MAX_VARIANTS = 50;
const MAX_PRICE = 10_000_000;
const SKU = /^[A-Z0-9][A-Z0-9._-]{0,39}$/;
const isMissing = (value) => value === undefined || value === null || value === "";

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

function readPrice(raw) {
  const price = isMissing(raw) || typeof raw === "object" ? NaN : Number(raw);
  return Number.isFinite(price) && price >= 0 && price <= MAX_PRICE ? Math.round(price * 100) / 100 : null;
}

function readCount(raw) {
  const count = isMissing(raw) || typeof raw === "object" ? NaN : Number(raw);
  return Number.isInteger(count) && count >= 0 && count <= MAX_STOCK ? count : null;
}

function readVariants(raw, current, fail) {
  if (!Array.isArray(raw) || raw.length > MAX_VARIANTS) return fail("variants", `Options must be a list of up to ${MAX_VARIANTS}`);
  const names = new Set();
  const ids = new Set();
  return raw.map((entry, i) => {
    const at = (field) => `variants.${i}.${field}`;
    const line = `Option ${i + 1}`;
    const clean = (field) => (typeof entry?.[field] === "string" ? entry[field].trim() : "");
    const variant = { name: clean("name"), colour: clean("colour"), size: clean("size"), sku: clean("sku").toUpperCase() };
    if (!variant.name) variant.name = [variant.colour, variant.size].filter(Boolean).join(" / ");
    if (!variant.name || variant.name.length > 80) fail(at("name"), `${line} needs a name of up to 80 characters`);
    if (variant.colour.length > 40) fail(at("colour"), `${line}: colour can have up to 40 characters`);
    if (variant.size.length > 40) fail(at("size"), `${line}: size can have up to 40 characters`);
    if (names.has(variant.name.toLowerCase())) fail(at("name"), `Two options are called "${variant.name}"`);
    names.add(variant.name.toLowerCase());
    if (variant.sku && !SKU.test(variant.sku)) fail(at("sku"), `${line}: a SKU uses letters, digits, dots, dashes and underscores`);

    variant.price = readPrice(entry?.price);
    if (variant.price === null) fail(at("price"), `${line} needs a price of 0 or more`);

    if (entry?._id) {
      const known = findVariant(current, String(entry._id));
      if (!known || ids.has(String(entry._id))) fail(at("name"), `${line} was changed elsewhere. Reload the product`);
      ids.add(String(entry._id));
      variant._id = known?._id;
    }
    // An existing option without a stock value keeps the one it has when the change is saved.
    if (variant._id && isMissing(entry.stock)) return variant;
    variant.stock = readCount(entry?.stock);
    if (variant.stock === null) fail(at("stock"), `${line} needs a whole number of 0 or more in stock`);
    return variant;
  });
}

function readAttributes(raw, family, fail) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail("attributes", "Comparison values must be a list of fields");
  const given = Object.fromEntries(Object.entries(raw).filter(([, value]) => !isMissing(value)));
  if (!Object.keys(given).length) return {};
  if (!family) return fail("attributes", "Choose a product family before adding comparison values");
  const clean = cleanAttributes(family, given);
  for (const key of Object.keys(given)) {
    if (!(key in clean)) fail(`attributes.${key}`, `${FAMILIES[family].attributes[key]?.label || key} is not a valid value for ${FAMILIES[family].name.toLowerCase()}`);
  }
  return clean;
}

/** Checks a product sent by an administrator. Unknown fields are ignored. Returns { data } or { error, errors }. */
export function readProduct(body, { partial = false, current = null } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "Invalid product payload", errors: {} };
  const data = {};
  const errors = {};
  const fail = (field, message) => { errors[field] ??= message; };
  const wants = (field) => !partial || body[field] !== undefined;

  const text = (field, label, max, { required = false } = {}) => {
    if (required ? !wants(field) : body[field] === undefined) return;
    const value = typeof body[field] === "string" ? body[field].trim() : body[field] === null && !required ? "" : null;
    if (value === null || value.length > max || (required && !value)) {
      fail(field, required ? `Product ${label} must be between 1 and ${max} characters` : `Product ${label} must be a string up to ${max} characters`);
    } else data[field] = value;
  };
  text("name", "name", 160, { required: true });
  text("category", "category", 80, { required: true });
  text("description", "description", 2000);
  text("shortDescription", "short description", 160);
  text("brand", "brand", 80);
  text("subcategory", "subcategory", 80);
  text("colour", "colour", 40);

  if (body.sku !== undefined) {
    const sku = typeof body.sku === "string" ? body.sku.trim().toUpperCase() : body.sku === null ? "" : null;
    if (sku === null || (sku && !SKU.test(sku))) fail("sku", "A SKU uses up to 40 letters, digits, dots, dashes and underscores");
    else data.sku = sku;
  }

  if (body.family !== undefined) {
    if (isMissing(body.family)) data.family = "";
    else if (typeof body.family === "string" && Object.hasOwn(FAMILIES, body.family)) data.family = body.family;
    else fail("family", "Choose one of the listed product families");
  }
  if (body.attributes !== undefined) {
    data.attributes = readAttributes(body.attributes, data.family ?? current?.family, fail);
  } else if (data.family !== undefined && data.family !== (current?.family || "")) {
    // Values belong to a family's own fields, so they do not carry over to another one.
    data.attributes = {};
  }

  if (body.variants !== undefined) data.variants = readVariants(body.variants, current, fail);
  const hasVariants = data.variants ? data.variants.length > 0 : Boolean(current?.variants?.length);

  if (hasVariants) {
    // Price and stock come from the options.
    if (partial && !data.variants && (body.price !== undefined || body.stock !== undefined)) {
      fail(body.price !== undefined ? "price" : "stock", "This product has options. Change the price and stock of each option instead");
    }
  } else {
    if (wants("price")) {
      const price = readPrice(body.price);
      if (price === null) fail("price", "Product price must be a non-negative number");
      else data.price = price;
    }
    if (wants("stock")) {
      const stock = body.stock === undefined ? 0 : readCount(body.stock);
      if (stock === null) fail("stock", "Product stock must be a non-negative integer");
      else data.stock = stock;
    }
  }

  if (body.lowStockThreshold !== undefined) {
    const level = isMissing(body.lowStockThreshold) ? null : readCount(body.lowStockThreshold);
    if (level === null && !isMissing(body.lowStockThreshold)) fail("lowStockThreshold", "The low-stock level must be a whole number of 0 or more");
    else data.lowStockThreshold = level;
  }

  if (body.status !== undefined) {
    if (!PRODUCT_STATUSES.includes(body.status)) fail("status", "Status must be active, draft or archived");
    else Object.assign(data, statusFields(body.status));
  }

  if (body.image !== undefined) {
    if (!isSafeImageUrl(body.image)) fail("image", "Product image must be a valid http(s) URL or relative path");
    else data.image = body.image;
  }

  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags) || body.tags.length > 20 || body.tags.some((t) => typeof t !== "string" || t.length > 40)) {
      fail("tags", "Product tags must be an array of up to 20 short strings");
    } else data.tags = [...new Set(body.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))];
  }
  if (body.features !== undefined) {
    if (!Array.isArray(body.features) || body.features.length > 15 || body.features.some((f) => typeof f !== "string" || f.length > 160)) {
      fail("features", "Product features must be an array of up to 15 strings");
    } else data.features = body.features.map((f) => f.trim()).filter(Boolean);
  }
  if (body.specs !== undefined) {
    if (!body.specs || typeof body.specs !== "object" || Array.isArray(body.specs)) {
      fail("specs", "Product specs must be a key-value object");
    } else {
      data.specs = {};
      for (const [k, v] of Object.entries(body.specs).slice(0, 20)) {
        if (typeof v === "string" && k.trim() && v.trim()) data.specs[k.trim().slice(0, 60)] = v.trim().slice(0, 160);
      }
    }
  }

  const [first] = Object.values(errors);
  if (first) return { error: first, errors };
  if (partial && !Object.keys(data).length) return { error: "No valid product fields provided for update", errors: {} };
  return { data };
}

export const statusFields = (status) => ({ status, archivedAt: status === "archived" ? new Date() : null });

const totals = (variants) => ({
  price: Math.min(...variants.map((v) => v.price)),
  stock: variants.reduce((sum, v) => sum + v.stock, 0)
});

/** A SKU names one thing in the whole shop. Returns the first one that is already taken. */
export async function takenSku(data, ownId = null) {
  const own = [data.sku, ...(data.variants || []).map((v) => v.sku)].filter(Boolean);
  const twice = own.find((sku, i) => own.indexOf(sku) !== i);
  if (twice) return twice;
  if (!own.length) return null;
  const other = await Product.findOne({
    ...(ownId ? { _id: { $ne: ownId } } : {}),
    $or: [{ sku: { $in: own } }, { "variants.sku": { $in: own } }]
  }).select("sku variants.sku").lean();
  return other ? own.find((sku) => sku === other.sku || other.variants?.some((v) => v.sku === sku)) || own[0] : null;
}

const stockLines = (product) =>
  product.variants?.length
    ? product.variants.map((v) => ({ variant: v._id, variantName: v.name, stock: v.stock }))
    : [{ variant: null, variantName: "", stock: product.stock || 0 }];

/** History for a saved product: what each option (or the product) had before and has now. */
async function recordEdit(before, after, actor, type = "edit") {
  const key = (line) => String(line.variant || "");
  const old = new Map((before ? stockLines(before) : []).map((line) => [key(line), line]));
  const now = new Map(stockLines(after).map((line) => [key(line), line]));
  const entries = [];
  for (const id of new Set([...old.keys(), ...now.keys()])) {
    const line = now.get(id) || old.get(id);
    const from = old.get(id)?.stock || 0;
    const to = now.get(id)?.stock || 0;
    if (from === to) continue;
    entries.push({
      product: after._id, productName: after.name, variant: line.variant, variantName: line.variantName, type,
      delta: to - from, stockBefore: from, stockAfter: to, actor: actor?.id || null, actorEmail: actor?.email || ""
    });
  }
  await recordMovements(entries);
}

export async function createProductRecord(data, actor) {
  const record = data.variants?.length ? { ...data, ...totals(data.variants) } : data;
  const product = await Product.create(record);
  await recordEdit(null, product.toObject(), actor, "initial");
  return product;
}

/**
 * Saves an edit. Stock that was not part of the edit is never written back, and an edit that does
 * change it only goes through on the numbers it was based on. Orders placed meanwhile stay counted.
 */
export async function updateProductRecord(id, data, actor) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const before = await Product.findById(id).lean();
    if (!before) return { error: "Product not found", status: 404 };
    const { stock, ...set } = data;

    if (!data.variants || (!data.variants.length && !before.variants?.length)) {
      delete set.variants;
      if (stock !== undefined) {
        const moved = await adjustStock({ productId: id, mode: "set", value: stock, type: "edit", actor });
        if (moved.error) return moved;
      }
      const product = Object.keys(set).length
        ? await Product.findByIdAndUpdate(id, { $set: set }, { returnDocument: "after", runValidators: true })
        : await Product.findById(id);
      return product ? { product, before } : { error: "Product not found", status: 404 };
    }

    if (data.variants.length) {
      set.variants = data.variants.map((v) => {
        const known = findVariant(before, v._id);
        return { ...v, _id: v._id || new mongoose.Types.ObjectId(), stock: v.stock ?? known?.stock ?? 0 };
      });
      Object.assign(set, totals(set.variants));
    } else {
      set.stock = stock ?? before.stock;
    }
    const unchanged = before.variants?.length
      ? { variants: { $size: before.variants.length }, $and: before.variants.map((v) => ({ variants: { $elemMatch: { _id: v._id, stock: v.stock } } })) }
      : { stock: before.stock, "variants.0": { $exists: false } };
    const product = await Product.findOneAndUpdate({ _id: id, ...unchanged }, { $set: set }, { returnDocument: "after", runValidators: true });
    if (!product) continue;
    await recordEdit(before, product.toObject(), actor);
    return { product, before };
  }
  return { error: "This product is changing right now. Please try again", status: 409 };
}

/** A copy to edit, hidden from shoppers and with nothing in stock. */
export async function duplicateProductRecord(source, actor) {
  const base = source.name.replace(/ \(copy(?: \d+)?\)$/, "").slice(0, 145);
  let name = `${base} (copy)`;
  for (let n = 2; await Product.exists({ name }); n += 1) name = `${base} (copy ${n})`;
  const keep = ["description", "category", "price", "image", "tags", "features", "specs", "family", "subcategory", "brand", "shortDescription", "colour", "attributes", "demoSpecs", "lowStockThreshold"];
  return createProductRecord({
    ...Object.fromEntries(keep.filter((k) => source[k] !== undefined).map((k) => [k, source[k]])),
    name,
    images: (source.images || []).map(({ _id, ...image }) => image),
    variants: (source.variants || []).map(({ name: label, colour, size, price }) => ({ name: label, colour, size, price, sku: "", stock: 0 })),
    stock: 0,
    status: "draft"
  }, actor);
}

/** Removes an uploaded file, unless a duplicated product still shows it. */
export async function deleteUnusedImage(assetId) {
  if (!assetId || (await Product.exists({ "images.assetId": assetId }))) return;
  await deleteStoredImage(assetId).catch((error) => console.error("[upload] Asset cleanup failed:", error.message));
}

/** Deletes a product and what only makes sense with it. Past orders keep their own copy of name and price. */
export async function deleteProductRecord(id) {
  if (await Order.exists({ "items.product": String(id), status: { $in: ["pending", "paid", "shipped"] } })) {
    return { error: "This product is part of an open order. Archive it instead", status: 409 };
  }
  const product = await Product.findByIdAndDelete(id).lean();
  if (!product) return { error: "Product not found", status: 404 };
  await Promise.all([
    Review.deleteMany({ product: id }),
    ProductView.deleteMany({ product: id }),
    Cart.updateMany({ "items.product": id }, { $pull: { items: { product: id } } })
  ]);
  for (const image of product.images || []) await deleteUnusedImage(image.assetId);
  return { product };
}
