import mongoose from "mongoose";
import Product from "../models/Product.js";
import StockMovement from "../models/StockMovement.js";
import { recordAudit } from "../services/auditService.js";
import { adjustStock, ADJUSTMENT_TYPES, MAX_STOCK, stockCounts, stockRows } from "../services/inventoryService.js";
import { contains, oneOf, pageParams, pagination, textParam } from "../services/queryHelpers.js";

const MAX_LINES = 100;
const SORTS = { "stock-low": { stock: 1 }, "stock-high": { stock: -1 }, name: { name: 1 }, updated: { updatedAt: -1 } };

export async function listInventory(req, res) {
  const query = req.query || {};
  const paging = pageParams(query, { limit: 25 });
  const match = { status: { $ne: "archived" } };
  const category = textParam(query.category, 80);
  if (category) match.category = category;
  const q = textParam(query.q);
  const search = q ? [{ $match: { $or: ["name", "variantName", "sku"].map((field) => ({ [field]: contains(q) })) } }] : [];
  const state = oneOf(query.state, ["ok", "low", "out"]);
  const rows = [...stockRows(match), ...search, ...(state ? [{ $match: { state } }] : [])];
  const sort = SORTS[oneOf(query.sort, Object.keys(SORTS), "stock-low")];
  const [items, [count], summary] = await Promise.all([
    Product.aggregate([...rows, { $sort: { ...sort, productId: 1, variantId: 1 } }, { $skip: paging.skip }, { $limit: paging.limit }]).collation({ locale: "en" }),
    Product.aggregate([...rows, { $count: "n" }]),
    stockCounts()
  ]);
  res.json({ items, pagination: pagination(paging, count?.n || 0), summary });
}

/** Changes the stock of one or many lines. Each line succeeds or fails on its own and is reported. */
export async function adjustInventory(req, res) {
  const { items, reason, note } = req.body || {};
  if (!Array.isArray(items) || !items.length || items.length > MAX_LINES) return res.status(400).json({ message: `Send between 1 and ${MAX_LINES} stock changes` });
  if (!ADJUSTMENT_TYPES.includes(reason)) return res.status(400).json({ message: "Choose a reason for the stock change" });
  if (note !== undefined && (typeof note !== "string" || note.length > 240)) return res.status(400).json({ message: "A note can have up to 240 characters" });
  const seen = new Set();
  for (const line of items) {
    const validId = typeof line?.productId === "string" && mongoose.isValidObjectId(line.productId) && (!line.variantId || (typeof line.variantId === "string" && mongoose.isValidObjectId(line.variantId)));
    if (!validId) return res.status(400).json({ message: "Every stock change needs a valid product" });
    const key = `${line.productId}:${line.variantId || ""}`;
    if (seen.has(key)) return res.status(400).json({ message: "The same product is listed twice" });
    seen.add(key);
    const { mode, value } = line;
    if (!["set", "add"].includes(mode) || !Number.isInteger(value) || Math.abs(value) > MAX_STOCK || (mode === "set" && value < 0) || (mode === "add" && value === 0)) {
      return res.status(400).json({ message: mode === "add" ? "Enter a whole number other than 0" : "Enter a whole number of 0 or more" });
    }
  }

  const results = [];
  for (const { productId, variantId = null, mode, value } of items) {
    const outcome = await adjustStock({ productId, variantId: variantId || null, mode, value, type: reason, note: (note || "").trim(), actor: req.user });
    results.push(outcome.error
      ? { productId, variantId: variantId || null, ok: false, message: outcome.error }
      : { productId, variantId: variantId || null, ok: true, name: outcome.product.name, before: outcome.before, after: outcome.after });
  }
  const changed = results.filter((r) => r.ok && r.before !== r.after);
  if (changed.length) {
    await recordAudit(req, {
      action: "inventory.adjust", entityType: "inventory", entityId: changed.length === 1 ? changed[0].productId : "",
      summary: changed.length === 1 ? `Stock of ${changed[0].name}: ${changed[0].before} to ${changed[0].after}` : `Changed the stock of ${changed.length} items`,
      changes: { reason, items: changed.map(({ name, before, after }) => ({ name, before, after })) }
    });
  }
  res.json({ results, changed: changed.length, failed: results.filter((r) => !r.ok).length });
}

export async function listMovements(req, res) {
  const query = req.query || {};
  const paging = pageParams(query, { limit: 25 });
  const filter = {};
  const type = oneOf(query.type, StockMovement.schema.path("type").enumValues);
  if (type) filter.type = type;
  const product = textParam(query.product, 24);
  if (product) {
    if (!mongoose.isValidObjectId(product)) return res.status(400).json({ message: "Invalid product identifier" });
    filter.product = product;
  }
  const q = textParam(query.q);
  if (q) filter.$or = [{ productName: contains(q) }, { variantName: contains(q) }];
  const [items, total] = await Promise.all([
    StockMovement.find(filter).sort({ createdAt: -1, _id: -1 }).skip(paging.skip).limit(paging.limit).lean(),
    StockMovement.countDocuments(filter)
  ]);
  res.json({ items, pagination: pagination(paging, total) });
}
