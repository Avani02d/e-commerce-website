import mongoose from "mongoose";
import Product, { ON_SALE } from "../models/Product.js";
import StockMovement from "../models/StockMovement.js";
import User from "../models/User.js";
import { enqueueNotification } from "./notificationService.js";

export const LOW_STOCK_THRESHOLD = 10;
export const MAX_STOCK = 1_000_000;
export const ADJUSTMENT_TYPES = ["restock", "correction", "damage", "return"];
const ATTEMPTS = 6;

const thresholdOf = (product) => product.lowStockThreshold ?? LOW_STOCK_THRESHOLD;
export const findVariant = (product, variantId) =>
  variantId ? (product?.variants || []).find((v) => String(v._id) === String(variantId)) || null : null;

export function stockState(stock, threshold = LOW_STOCK_THRESHOLD) {
  if (stock < 1) return "out";
  return stock <= threshold ? "low" : "ok";
}

/** Filter and update that move one stock number, and with it the product total, in a single write. */
function stockWrite({ product, variant }, delta, extra = {}) {
  const enough = delta < 0 ? { stock: { $gte: -delta } } : {};
  if (variant) {
    return [
      { _id: product, variants: { $elemMatch: { _id: variant, ...enough } } },
      { $inc: { stock: delta, "variants.$.stock": delta, ...extra } }
    ];
  }
  return [{ _id: product, "variants.0": { $exists: false }, ...enough }, { $inc: { stock: delta, ...extra } }];
}

function movement(product, variantId, delta, rest) {
  const variant = findVariant(product, variantId);
  const after = variant ? variant.stock : product.stock;
  return {
    product: product._id, productName: product.name, variant: variant?._id || null, variantName: variant?.name || "",
    delta, stockBefore: after - delta, stockAfter: after, ...rest
  };
}

export async function recordMovements(entries) {
  if (!entries.length) return;
  try {
    await StockMovement.insertMany(entries);
  } catch (error) {
    console.error("[inventory] Stock history could not be saved:", error.message);
  }
}

/** Undoes a reservation whose order never came to exist. Leaves no history. */
export async function undoReservation(reserved) {
  for (const { item } of reserved) {
    await Product.updateOne(...stockWrite(item, item.quantity, { soldCount: -item.quantity }));
  }
}

/** Takes stock for every item or for none. Items: { product, variant, quantity }. */
export async function reserveStock(items) {
  const reserved = [];
  for (const item of items) {
    const [filter, update] = stockWrite(item, -item.quantity, { soldCount: item.quantity });
    const product = await Product.findOneAndUpdate({ ...filter, ...ON_SALE }, update, { returnDocument: "after" }).lean();
    if (!product) {
      await undoReservation(reserved);
      return { ok: false, message: "Stock changed while placing the order" };
    }
    reserved.push({ item, product });
  }
  return { ok: true, reserved };
}

/** History and alerts for a reservation, once its order is saved. */
export async function confirmReservation(reserved, orderId) {
  await recordMovements(reserved.map(({ item, product }) => movement(product, item.variant, -item.quantity, { type: "order", order: orderId })));
  await alertLowStock(reserved.map(({ item, product }) => ({ product, variantId: item.variant, delta: -item.quantity })), orderId);
}

/** Emails administrators when a sale takes something to its low-stock level, or to zero. */
async function alertLowStock(changes, reference) {
  try {
    const crossed = changes.filter(({ product, variantId, delta }) => {
      const after = findVariant(product, variantId)?.stock ?? product.stock;
      const limit = thresholdOf(product);
      return stockState(after, limit) !== "ok" && stockState(after, limit) !== stockState(after - delta, limit);
    });
    if (!crossed.length) return;
    const admins = await User.find({ role: "admin" }).select("email").limit(10).lean();
    for (const { product, variantId } of crossed) {
      const variant = findVariant(product, variantId);
      for (const admin of admins) {
        await enqueueNotification({
          type: "low_stock_alert",
          recipient: admin.email,
          idempotencyKey: `low_stock:${product._id}:${variantId || "all"}:${reference}:${admin._id}`,
          templateData: { productName: variant ? `${product.name} (${variant.name})` : product.name, stock: variant ? variant.stock : product.stock }
        });
      }
    }
  } catch (error) {
    console.error("[notification] low_stock_alert failed:", error.message);
  }
}

/** Puts a cancelled order's items back. An option that no longer exists has nowhere to go; the history says so. */
export async function restockOrderItems(order, actor = null) {
  if (mongoose.connection.readyState !== 1) return;
  const entries = [];
  for (const item of order.items) {
    if (!mongoose.isValidObjectId(item.product)) continue;
    const variant = item.variant || null;
    const [filter, update] = stockWrite({ product: item.product, variant }, item.quantity, { soldCount: -item.quantity });
    const product = await Product.findOneAndUpdate(filter, update, { returnDocument: "after" }).lean();
    if (product) {
      entries.push(movement(product, variant, item.quantity, { type: "cancellation", order: order._id, actor: actor?.id || null, actorEmail: actor?.email || "" }));
      continue;
    }
    const changed = await Product.findByIdAndUpdate(item.product, { $inc: { soldCount: -item.quantity } }, { returnDocument: "after" }).lean();
    if (changed) {
      entries.push({
        ...movement(changed, null, 0, { type: "cancellation", order: order._id, actor: actor?.id || null, actorEmail: actor?.email || "" }),
        variantName: item.variantName || "",
        note: `${item.quantity} not returned: the product's options changed after the order`
      });
    }
  }
  await recordMovements(entries);
}

/**
 * Changes one stock number on an administrator's behalf. mode "set" gives the new count, "add" the difference.
 * The write only goes through if the count is still the one that was read, so a sale in between is never lost.
 */
export async function adjustStock({ productId, variantId = null, mode, value, type, note = "", actor }) {
  if (!mongoose.isValidObjectId(productId) || (variantId && !mongoose.isValidObjectId(variantId))) return { error: "Invalid product identifier", status: 400 };
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const current = await Product.findById(productId).lean();
    if (!current) return { error: "Product not found", status: 404 };
    const variant = findVariant(current, variantId);
    if (variantId && !variant) return { error: "This option no longer exists", status: 404 };
    if (!variantId && current.variants?.length) return { error: `${current.name} has options. Change the stock of each option instead`, status: 400 };

    const before = variant ? variant.stock : current.stock;
    const after = mode === "set" ? value : before + value;
    if (after < 0) return { error: `Only ${before} in stock, so ${-value} cannot be removed`, status: 409 };
    if (after > MAX_STOCK) return { error: `Stock cannot exceed ${MAX_STOCK.toLocaleString("en-IN")}`, status: 400 };
    const delta = after - before;
    if (!delta) return { product: current, before, after, delta };

    const [filter, update] = stockWrite({ product: productId, variant: variantId }, delta);
    const guard = variant ? { variants: { $elemMatch: { _id: variantId, stock: before } } } : { stock: before };
    const product = await Product.findOneAndUpdate({ ...filter, ...guard }, update, { returnDocument: "after" }).lean();
    if (!product) continue;
    await recordMovements([movement(product, variantId, delta, { type, note, actor: actor?.id || null, actorEmail: actor?.email || "" })]);
    return { product, before, after, delta };
  }
  return { error: "Stock is changing right now. Please try again", status: 409 };
}

/** One row per thing that has its own stock: a variant, or a product without variants. */
export function stockRows(match = {}) {
  return [
    { $match: match },
    {
      $project: {
        name: 1, category: 1, image: 1, images: 1, status: { $ifNull: ["$status", "active"] }, updatedAt: 1,
        threshold: { $ifNull: ["$lowStockThreshold", LOW_STOCK_THRESHOLD] },
        unit: {
          $cond: [
            { $gt: [{ $size: { $ifNull: ["$variants", []] } }, 0] },
            "$variants",
            [{ _id: null, name: "", sku: "$sku", price: "$price", stock: { $ifNull: ["$stock", 0] } }]
          ]
        }
      }
    },
    { $unwind: "$unit" },
    {
      $project: {
        _id: 0, productId: "$_id", variantId: "$unit._id", name: 1, variantName: "$unit.name", sku: { $ifNull: ["$unit.sku", ""] },
        category: 1, image: 1, images: 1, status: 1, updatedAt: 1, threshold: 1, price: "$unit.price", stock: "$unit.stock",
        state: {
          $switch: {
            branches: [
              { case: { $lte: ["$unit.stock", 0] }, then: "out" },
              { case: { $lte: ["$unit.stock", "$threshold"] }, then: "low" }
            ],
            default: "ok"
          }
        }
      }
    }
  ];
}

export async function stockCounts() {
  const rows = await Product.aggregate([
    ...stockRows({ status: { $ne: "archived" } }),
    { $group: { _id: "$state", count: { $sum: 1 }, units: { $sum: "$stock" }, value: { $sum: { $multiply: ["$stock", "$price"] } } } }
  ]);
  const of = (state) => rows.find((r) => r._id === state)?.count || 0;
  return {
    ok: of("ok"), low: of("low"), out: of("out"),
    units: rows.reduce((sum, r) => sum + r.units, 0),
    value: Math.round(rows.reduce((sum, r) => sum + r.value, 0) * 100) / 100
  };
}

export const lowStockRows = (limit = 20) =>
  Product.aggregate([...stockRows({ status: { $ne: "archived" } }), { $match: { state: { $ne: "ok" } } }, { $sort: { stock: 1, name: 1 } }, { $limit: limit }]);

/** What exactly is being bought: the product itself, or one of its options. */
export function sellable(product, variantId) {
  if (!product.variants?.length) {
    if (variantId) return { error: `The chosen option of ${product.name} is no longer available` };
    return { variant: null, name: product.name, sku: product.sku || "", price: product.price, stock: product.stock };
  }
  if (!variantId) return { error: `Choose an option of ${product.name} first` };
  const variant = findVariant(product, variantId);
  if (!variant) return { error: `The chosen option of ${product.name} is no longer available` };
  return { variant, name: `${product.name} (${variant.name})`, sku: variant.sku || "", price: variant.price, stock: variant.stock };
}
