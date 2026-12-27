import mongoose from "mongoose";
import { getPaymentMode } from "../config/env.js";
import Order from "../models/Order.js";
import Product, { ON_SALE } from "../models/Product.js";
import User from "../models/User.js";
import {
  evaluateCoupon,
  releaseCouponForOrder,
  reserveCouponForOrder
} from "../services/couponService.js";
import { recordAudit } from "../services/auditService.js";
import { confirmReservation, reserveStock, restockOrderItems, sellable, undoReservation } from "../services/inventoryService.js";
import { nextStatuses } from "../services/orderStatus.js";
import { enqueueNotification } from "../services/notificationService.js";
import { getReservationWindowMs, reconcileExpiredOrdersIfDue } from "../services/reservationService.js";

const IS_SERVERLESS = () => process.env.VERCEL === "1" || process.env.SERVERLESS === "true";

async function notifyOrderUser(userId, payload) {
  const work = User.findById(userId)
    .select("email")
    .lean()
    .then((u) => {
      if (!u?.email) return null;
      return enqueueNotification({ ...payload, recipient: u.email });
    })
    .catch((error) => console.error(`[notification] ${payload.type} failed:`, error.message));

  if (IS_SERVERLESS()) {
    await work;
  }
}

function orderShortRef(orderId) {
  return String(orderId).slice(-8).toUpperCase();
}

const MAX_QUANTITY_PER_ITEM = Math.max(1, Number(process.env.MAX_ORDER_QTY_PER_ITEM) || 10);
const MAX_LINE_ITEMS = 50;
const MAX_OPEN_COD_ORDERS_PER_USER = Math.max(1, Number(process.env.MAX_OPEN_COD_ORDERS_PER_USER) || 5);

function pickShippingAddress(raw) {
  if (!raw || typeof raw !== "object") return { error: "Complete shipping details are required" };
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  const line1 = typeof raw.line1 === "string" ? raw.line1.trim() : "";
  const line2 = typeof raw.line2 === "string" ? raw.line2.trim() : "";
  const city = typeof raw.city === "string" ? raw.city.trim() : "";
  const state = typeof raw.state === "string" ? raw.state.trim() : "";
  const postalCode = typeof raw.postalCode === "string" ? raw.postalCode.trim() : "";
  const country = typeof raw.country === "string" && raw.country.trim() ? raw.country.trim() : "India";

  if (!name || !line1 || !city || !postalCode) {
    return { error: "Complete shipping details are required" };
  }
  if (
    name.length > 100 ||
    line1.length > 200 ||
    line2.length > 200 ||
    city.length > 100 ||
    state.length > 100 ||
    postalCode.length > 20 ||
    country.length > 80
  ) {
    return { error: "One or more shipping address fields exceed maximum length" };
  }

  return { data: { name, line1, line2, city, state, postalCode, country } };
}

export async function createOrder(req, res) {
  await reconcileExpiredOrdersIfDue();
  const { items, shippingAddress, paymentMethod: rawPaymentMethod, couponCode } = req.body || {};
  const requestedMethod = rawPaymentMethod === undefined ? "cod" : String(rawPaymentMethod).trim().toLowerCase();
  if (!["cod", "online"].includes(requestedMethod)) {
    return res.status(400).json({ message: 'paymentMethod must be "cod" or "online"' });
  }
  if (requestedMethod === "online") {
    let mode;
    try {
      mode = getPaymentMode();
    } catch (error) {
      return res.status(503).json({ message: error.message });
    }
    if (mode === "disabled") {
      return res.status(503).json({ message: "Online payments are currently disabled" });
    }
  }
  if (requestedMethod === "cod") {
    const openCodCount = await Order.countDocuments({
      user: req.user.id,
      paymentMethod: "cod",
      status: "pending"
    });
    if (openCodCount >= MAX_OPEN_COD_ORDERS_PER_USER) {
      return res.status(429).json({
        message: `You already have ${MAX_OPEN_COD_ORDERS_PER_USER} open Cash-on-Delivery orders. Please cancel one or wait for fulfillment before placing another.`
      });
    }
  }
  if (!Array.isArray(items) || !items.length) {
    return res.status(400).json({ message: "At least one item is required" });
  }
  if (items.length > MAX_LINE_ITEMS) {
    return res.status(400).json({ message: `Orders cannot exceed ${MAX_LINE_ITEMS} line items` });
  }

  const { data: safeAddress, error: addressError } = pickShippingAddress(shippingAddress);
  if (addressError) return res.status(400).json({ message: addressError });

  // Aggregate duplicate product entries so stock validation/reservation is exact.
  const aggregatedQuantities = new Map();
  for (const item of items) {
    const productId = typeof item?.product === "string" ? item.product.trim() : "";
    const quantity = Number(item?.quantity);
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ message: "Every order item must reference a valid product" });
    }
    const variantId = item.variant ?? null;
    if (variantId !== null && (typeof variantId !== "string" || !mongoose.isValidObjectId(variantId))) {
      return res.status(400).json({ message: "Every order item must reference a valid product option" });
    }
    const line = `${productId}:${variantId || ""}`;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY_PER_ITEM) {
      return res.status(400).json({ message: `Item quantity must be an integer between 1 and ${MAX_QUANTITY_PER_ITEM}` });
    }
    const nextQty = (aggregatedQuantities.get(line)?.quantity || 0) + quantity;
    if (nextQty > MAX_QUANTITY_PER_ITEM) {
      return res.status(400).json({ message: `Maximum ${MAX_QUANTITY_PER_ITEM} units allowed per product` });
    }
    aggregatedQuantities.set(line, { productId, variantId, quantity: nextQty });
  }

  const productIds = [...new Set([...aggregatedQuantities.values()].map((line) => line.productId))];
  const products = await Product.find({ _id: { $in: productIds }, ...ON_SALE }).lean();
  const productById = new Map(products.map((product) => [product._id.toString(), product]));

  const normalizedItems = [];
  const couponItems = [];
  let subtotalPaise = 0;

  for (const { productId, variantId, quantity } of aggregatedQuantities.values()) {
    const product = productById.get(productId);
    const choice = product && sellable(product, variantId);
    if (choice?.error) return res.status(409).json({ message: choice.error });
    if (!choice || choice.stock < quantity) {
      return res.status(409).json({ message: "One or more products are unavailable or out of stock" });
    }
    const unitPaise = Math.round(choice.price * 100);
    subtotalPaise += unitPaise * quantity;
    normalizedItems.push({
      product: product._id.toString(),
      name: choice.name.slice(0, 160),
      variant: choice.variant ? choice.variant._id.toString() : null,
      variantName: choice.variant?.name || "",
      sku: choice.sku,
      quantity,
      price: unitPaise / 100
    });
    couponItems.push({
      product: product._id.toString(),
      category: product.category,
      pricePaise: unitPaise,
      quantity
    });
  }

  let appliedCoupon = null;
  let discountPaise = 0;
  if (typeof couponCode === "string" && couponCode.trim()) {
    const evalResult = await evaluateCoupon({
      code: couponCode,
      items: couponItems,
      userId: req.user.id
    });
    if (!evalResult.valid) {
      return res.status(evalResult.status || 400).json({ message: evalResult.message });
    }
    appliedCoupon = evalResult.coupon;
    discountPaise = evalResult.discountPaise;
  }

  const totalPaise = Math.max(0, subtotalPaise - discountPaise);

  // Reserve stock atomically per product or option; on any failure nothing stays reserved.
  const reservation = await reserveStock(normalizedItems);
  if (!reservation.ok) return res.status(409).json({ message: reservation.message });
  const { reserved } = reservation;

  const orderId = new mongoose.Types.ObjectId();
  let couponReserved = false;
  if (appliedCoupon) {
    const couponSlot = await reserveCouponForOrder({
      coupon: appliedCoupon,
      userId: req.user.id,
      orderId,
      discountPaise
    });
    if (!couponSlot.ok) {
      await undoReservation(reserved);
      return res.status(409).json({ message: couponSlot.message });
    }
    couponReserved = true;
  }

  let order;
  try {
    const isOnlineOrder = requestedMethod === "online";
    order = await Order.create({
      _id: orderId,
      user: req.user.id,
      items: normalizedItems,
      subtotal: subtotalPaise / 100,
      discountAmount: discountPaise,
      couponCode: appliedCoupon ? appliedCoupon.code : null,
      couponId: appliedCoupon ? appliedCoupon._id : null,
      total: totalPaise / 100,
      paymentAmount: totalPaise,
      currency: "INR",
      paymentStatus: isOnlineOrder ? "pending" : "unpaid",
      paymentMethod: isOnlineOrder ? "online" : "cod",
      shippingAddress: safeAddress,
      ...(isOnlineOrder ? { reservationExpiresAt: new Date(Date.now() + getReservationWindowMs()) } : {})
    });
  } catch (error) {
    if (couponReserved) await releaseCouponForOrder(orderId);
    await undoReservation(reserved);
    throw error;
  }

  // The order exists from here on, so its stock stays taken whatever happens below.
  await confirmReservation(reserved, order._id);
  await notifyOrderUser(req.user.id, {
    type: "order_confirmation",
    idempotencyKey: `order_confirmation:${order._id}`,
    templateData: {
      orderRef: orderShortRef(order._id),
      isDemo: order.paymentMethod !== "razorpay",
      paymentMethod: order.paymentMethod,
      items: order.items,
      discountAmount: order.discountAmount,
      total: order.total
    }
  });
  return res.status(201).json(order);
}

export async function listOrders(req, res) {
  await reconcileExpiredOrdersIfDue();
  const orders = await Order.find({ user: req.user.id }).sort({ createdAt: -1 });
  res.json(orders);
}

export async function getOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid order identifier" });
  }
  await reconcileExpiredOrdersIfDue();
  const order = await Order.findOne({ _id: req.params.id, user: req.user.id });
  if (!order) return res.status(404).json({ message: "Order not found" });
  res.json(order);
}

export async function cancelOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid order identifier" });
  }
  const existing = await Order.findOne({ _id: req.params.id, user: req.user.id });
  if (!existing) return res.status(404).json({ message: "Order not found" });
  if (!["pending", "paid"].includes(existing.status)) {
    return res.status(409).json({ message: "Order cannot be cancelled" });
  }

  const updateDoc = { $set: { status: "cancelled" }, $unset: { reservationExpiresAt: "" } };
  if (existing.paymentStatus === "paid") {
    updateDoc.$set.paymentStatus = "refund_pending";
  }

  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id, status: { $in: ["pending", "paid"] } },
    updateDoc,
    { returnDocument: "after" }
  );
  if (!order) return res.status(409).json({ message: "Order cannot be cancelled" });
  await restockOrderItems(order);
  await releaseCouponForOrder(order._id);
  await notifyOrderUser(order.user, {
    type: "order_cancelled",
    idempotencyKey: `order_cancelled:${order._id}`,
    templateData: {
      orderRef: orderShortRef(order._id),
      paymentStatus: order.paymentStatus
    }
  });
  res.json(order);
}

export async function listAllOrders(_req, res) {
  const orders = await Order.find().populate("user", "name email").sort({ createdAt: -1 });
  res.json(orders);
}

/** Admin pages need to know which steps are still possible. */
const forAdmin = (order) => ({ ...order.toObject(), nextStatuses: nextStatuses(order) });

export async function getAdminOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid order identifier" });
  }
  const order = await Order.findById(req.params.id).populate("user", "name email");
  if (!order) return res.status(404).json({ message: "Order not found" });
  res.json(forAdmin(order));
}

export async function updateOrderStatus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid order identifier" });
  }
  const status = req.body?.status;
  if (!["pending", "paid", "shipped", "delivered", "cancelled"].includes(status)) {
    return res.status(400).json({ message: "Invalid order status" });
  }
  const existing = await Order.findById(req.params.id);
  if (!existing) return res.status(404).json({ message: "Order not found" });
  if (existing.status === status) {
    if (status === "cancelled") return res.status(409).json({ message: "Order is already cancelled" });
    return res.json(forAdmin(await existing.populate("user", "name email")));
  }
  if (!nextStatuses(existing).includes(status)) {
    const message = existing.status === "cancelled"
      ? "Cancelled orders cannot be reopened"
      : existing.status === "pending" && existing.paymentMethod !== "cod"
        ? "This order has not been paid for yet, so it can only be cancelled"
        : `An order that is ${existing.status} cannot become ${status}`;
    return res.status(409).json({ message });
  }

  const cancelling = status === "cancelled";
  const refund = cancelling && existing.paymentStatus === "paid";
  // Only from the state that was checked above: a cancellation or payment in between wins.
  const order = await Order.findOneAndUpdate(
    { _id: existing._id, status: existing.status, paymentStatus: existing.paymentStatus },
    { $set: { status, ...(refund ? { paymentStatus: "refund_pending" } : {}) }, $unset: { reservationExpiresAt: "" } },
    { returnDocument: "after" }
  ).populate("user", "name email");
  if (!order) return res.status(409).json({ message: "This order was changed meanwhile. Reload and try again" });

  if (cancelling) {
    await restockOrderItems(order, req.user);
    await releaseCouponForOrder(order._id);
  }
  await recordAudit(req, {
    action: "order.status", entityType: "order", entityId: order._id, summary: `Order #${orderShortRef(order._id)}: ${existing.status} to ${status}`,
    changes: { status: { from: existing.status, to: status } }
  });
  if (order.user?.email) {
    const type = cancelling ? "order_cancelled" : "order_status";
    const work = enqueueNotification({
      type,
      recipient: order.user.email,
      idempotencyKey: cancelling ? `order_cancelled:${order._id}` : `order_status:${order._id}:${status}`,
      templateData: cancelling
        ? { orderRef: orderShortRef(order._id), paymentStatus: order.paymentStatus }
        : { orderRef: orderShortRef(order._id), status, isDemo: order.paymentMethod !== "razorpay" }
    }).catch((error) => console.error(`[notification] ${type} failed:`, error.message));
    if (IS_SERVERLESS()) await work;
  }
  res.json(forAdmin(order));
}
