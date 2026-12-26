import crypto from "node:crypto";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import { getPaymentMode } from "../config/env.js";
import Cart from "../models/Cart.js";
import Order from "../models/Order.js";
import User from "../models/User.js";
import { markCouponRedeemed } from "../services/couponService.js";
import { enqueueNotification } from "../services/notificationService.js";
import { reconcileExpiredOrdersIfDue } from "../services/reservationService.js";

const IS_SERVERLESS = () => process.env.VERCEL === "1" || process.env.SERVERLESS === "true";

async function notifyPaymentConfirmed(order) {
  const work = User.findById(order.user)
    .select("email")
    .lean()
    .then((u) => {
      if (!u?.email) return null;
      return enqueueNotification({
        type: "payment_confirmed",
        recipient: u.email,
        idempotencyKey: `payment_confirmed:${order._id}`,
        templateData: {
          orderRef: String(order._id).slice(-8).toUpperCase(),
          total: order.total,
          isDemo: order.paymentMethod !== "razorpay"
        }
      });
    })
    .catch((error) => console.error("[notification] payment_confirmed failed:", error.message));
  if (IS_SERVERLESS()) {
    await work;
  }
}

function getRazorpayClient() {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return null;
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
}

function timingSafeHexEqual(expected, received) {
  if (typeof expected !== "string" || typeof received !== "string") return false;
  const expectedBuf = Buffer.from(expected, "utf8");
  const receivedBuf = Buffer.from(received, "utf8");
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

function computeMockSignature(paymentOrderId, paymentId) {
  const secret = process.env.JWT_SECRET || "";
  if (!secret) throw new Error("JWT_SECRET is required for mock payment signing");
  return crypto
    .createHmac("sha256", secret)
    .update(`${paymentOrderId}|${paymentId}`)
    .digest("hex");
}

function getOrderAmountPaise(order) {
  if (Number.isInteger(order.paymentAmount) && order.paymentAmount > 0) {
    return order.paymentAmount;
  }
  return Math.round(Number(order.total) * 100);
}

function resolveModeOrRespond(res) {
  try {
    return getPaymentMode();
  } catch (error) {
    res.status(503).json({ message: error.message });
    return null;
  }
}

export async function createPaymentOrder(req, res) {
  const mode = resolveModeOrRespond(res);
  if (!mode) return;
  if (mode === "disabled") {
    return res.status(503).json({ message: "Online payments are currently disabled" });
  }
  await reconcileExpiredOrdersIfDue();

  const { orderId } = req.body || {};
  if (typeof orderId !== "string" || !mongoose.isValidObjectId(orderId)) {
    return res.status(400).json({ message: "A valid orderId is required" });
  }

  // Always load the authenticated user's order and derive payable amount on the server.
  const order = await Order.findOne({ _id: orderId, user: req.user.id });
  if (!order) {
    return res.status(404).json({ message: "Order not found" });
  }
  if (order.status === "cancelled") {
    return res.status(409).json({ message: "Cannot pay for a cancelled order" });
  }
  if (order.paymentStatus === "paid" || order.status === "paid") {
    return res.status(409).json({ message: "Order is already paid" });
  }
  if (order.paymentMethod === "cod") {
    return res.status(400).json({ message: "Cash-on-delivery orders do not require online payment" });
  }
  if (order.reservationExpiresAt && order.reservationExpiresAt.getTime() <= Date.now()) {
    return res.status(409).json({ message: "Order reservation has expired. Please place a new order." });
  }

  const amountPaise = getOrderAmountPaise(order);
  if (!Number.isInteger(amountPaise) || amountPaise < 1) {
    return res.status(400).json({ message: "Order total must be a positive amount" });
  }

  const currency = order.currency || "INR";

  if (mode === "mock") {
    // Idempotent reuse of an existing pending mock payment order.
    if (order.paymentMethod === "mock" && order.razorpayOrderId && order.paymentStatus === "pending") {
      const mockPaymentId = `mock_pay_${order._id.toString()}`;
      return res.status(200).json({
        orderId: order._id.toString(),
        paymentOrderId: order.razorpayOrderId,
        amount: amountPaise,
        currency,
        keyId: "mock",
        mockPaymentId,
        mockSignature: computeMockSignature(order.razorpayOrderId, mockPaymentId)
      });
    }

    const paymentOrderId = `mock_ord_${crypto.randomBytes(8).toString("hex")}`;
    const mockPaymentId = `mock_pay_${order._id.toString()}`;

    order.paymentMethod = "mock";
    order.paymentStatus = "pending";
    order.paymentAmount = amountPaise;
    order.currency = currency;
    order.razorpayOrderId = paymentOrderId;
    await order.save();

    return res.status(201).json({
      orderId: order._id.toString(),
      paymentOrderId,
      amount: amountPaise,
      currency,
      keyId: "mock",
      mockPaymentId,
      mockSignature: computeMockSignature(paymentOrderId, mockPaymentId)
    });
  }

  // Razorpay sandbox (test) or live mode.
  const client = getRazorpayClient();
  if (!client) {
    return res.status(503).json({ message: "Razorpay is not configured" });
  }
  const targetMethod = mode === "test" ? "razorpay_test" : "razorpay";

  if (order.paymentMethod === targetMethod && order.razorpayOrderId && order.paymentStatus === "pending") {
    return res.status(200).json({
      orderId: order._id.toString(),
      paymentOrderId: order.razorpayOrderId,
      amount: amountPaise,
      currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      testMode: mode === "test"
    });
  }

  const rzpOrder = await client.orders.create({
    amount: amountPaise,
    currency,
    receipt: `shopwise-${order._id.toString()}`
  });

  order.paymentMethod = targetMethod;
  order.paymentStatus = "pending";
  order.paymentAmount = rzpOrder.amount;
  order.currency = rzpOrder.currency;
  order.razorpayOrderId = rzpOrder.id;
  await order.save();

  res.status(201).json({
    orderId: order._id.toString(),
    paymentOrderId: rzpOrder.id,
    amount: rzpOrder.amount,
    currency: rzpOrder.currency,
    keyId: process.env.RAZORPAY_KEY_ID,
    testMode: mode === "test"
  });
}

export async function verifyPayment(req, res) {
  const mode = resolveModeOrRespond(res);
  if (!mode) return;
  if (mode === "disabled") {
    return res.status(503).json({ message: "Online payments are currently disabled" });
  }
  await reconcileExpiredOrdersIfDue();

  const { orderId, paymentId, signature } = req.body || {};
  const paymentOrderId = req.body?.paymentOrderId || req.body?.razorpayOrderId;

  if (
    typeof orderId !== "string" ||
    !mongoose.isValidObjectId(orderId) ||
    typeof paymentOrderId !== "string" ||
    !paymentOrderId.trim() ||
    typeof paymentId !== "string" ||
    !paymentId.trim() ||
    typeof signature !== "string" ||
    !signature.trim()
  ) {
    return res.status(400).json({ message: "Incomplete payment verification data" });
  }

  const order = await Order.findOne({ _id: orderId, user: req.user.id });
  if (!order) {
    return res.status(404).json({ message: "Order not found" });
  }
  if (order.status === "cancelled") {
    return res.status(409).json({ message: "Cannot verify payment for a cancelled order" });
  }
  if (order.paymentStatus !== "paid" && order.reservationExpiresAt && order.reservationExpiresAt.getTime() <= Date.now()) {
    return res.status(409).json({ message: "Order reservation has expired. Please place a new order." });
  }

  // Idempotent handling for duplicate verification requests.
  if (order.paymentStatus === "paid") {
    if (order.razorpayPaymentId === paymentId && order.razorpayOrderId === paymentOrderId) {
      return res.json({
        verified: true,
        alreadyPaid: true,
        orderId: order._id.toString(),
        paymentId,
        status: order.status,
        paymentStatus: order.paymentStatus
      });
    }
    return res.status(409).json({ message: "Order has already been paid with a different payment" });
  }

  if (!order.razorpayOrderId || order.razorpayOrderId !== paymentOrderId) {
    return res.status(400).json({ message: "Payment order does not match this order" });
  }

  if (mode === "mock") {
    if (order.paymentMethod !== "mock") {
      return res.status(400).json({ message: "Payment mode mismatch for this order" });
    }
    const expected = computeMockSignature(paymentOrderId, paymentId);
    if (!timingSafeHexEqual(expected, signature)) {
      return res.status(400).json({ message: "Invalid payment signature" });
    }
  } else {
    const expectedMethod = mode === "test" ? "razorpay_test" : "razorpay";
    if (order.paymentMethod !== expectedMethod) {
      return res.status(400).json({ message: "Payment mode mismatch for this order" });
    }
    if (!process.env.RAZORPAY_KEY_SECRET) {
      return res.status(503).json({ message: "Razorpay is not configured" });
    }
    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${paymentOrderId}|${paymentId}`)
      .digest("hex");
    if (!timingSafeHexEqual(expected, signature)) {
      return res.status(400).json({ message: "Invalid payment signature" });
    }

    // Confirm captured status, amount, currency, and order binding directly with Razorpay.
    const client = getRazorpayClient();
    if (!client) {
      return res.status(503).json({ message: "Razorpay is not configured" });
    }
    let gatewayPayment;
    try {
      gatewayPayment = await client.payments.fetch(paymentId);
    } catch {
      return res.status(502).json({ message: "Unable to confirm payment status with payment provider" });
    }

    const expectedAmount = getOrderAmountPaise(order);
    if (
      gatewayPayment.order_id !== order.razorpayOrderId ||
      gatewayPayment.amount !== expectedAmount ||
      gatewayPayment.currency !== (order.currency || "INR")
    ) {
      return res.status(400).json({ message: "Payment details do not match the expected order" });
    }
    if (gatewayPayment.status !== "captured") {
      return res.status(409).json({ message: `Payment is not captured yet (status: ${gatewayPayment.status})` });
    }
  }

  // Prevent replay of a payment ID against another order and atomically mark paid.
  try {
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, user: req.user.id, paymentStatus: { $ne: "paid" }, status: "pending" },
      {
        $set: {
          status: "paid",
          paymentStatus: "paid",
          razorpayPaymentId: paymentId,
          paidAt: new Date()
        },
        $unset: { reservationExpiresAt: "" }
      },
      { returnDocument: "after" }
    );

    if (!updated) {
      const current = await Order.findOne({ _id: order._id, user: req.user.id });
      if (current?.paymentStatus === "paid" && current.razorpayPaymentId === paymentId) {
        return res.json({
          verified: true,
          alreadyPaid: true,
          orderId: current._id.toString(),
          paymentId,
          status: current.status,
          paymentStatus: current.paymentStatus
        });
      }
      return res.status(409).json({ message: "Order state changed during payment verification" });
    }

    await Cart.findOneAndDelete({ user: req.user.id });
    await markCouponRedeemed(updated._id);
    await notifyPaymentConfirmed(updated);

    return res.json({
      verified: true,
      orderId: updated._id.toString(),
      paymentId,
      status: updated.status,
      paymentStatus: updated.paymentStatus
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "This payment has already been applied to an order" });
    }
    throw error;
  }
}

export async function handleRazorpayWebhook(req, res) {
  const mode = resolveModeOrRespond(res);
  if (!mode) return;
  if (mode === "disabled") {
    return res.status(503).json({ message: "Online payments are currently disabled" });
  }
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return res.status(503).json({ message: "Webhook secret is not configured" });
  }

  const signature = req.headers["x-razorpay-signature"];
  if (!Buffer.isBuffer(req.body) || typeof signature !== "string" || !signature.trim()) {
    return res.status(400).json({ message: "Invalid webhook signature" });
  }

  const expected = crypto.createHmac("sha256", webhookSecret).update(req.body).digest("hex");
  if (!timingSafeHexEqual(expected, signature)) {
    return res.status(400).json({ message: "Invalid webhook signature" });
  }
  await reconcileExpiredOrdersIfDue();

  let payload;
  try {
    payload = JSON.parse(req.body.toString("utf8"));
  } catch {
    return res.status(400).json({ message: "Invalid webhook JSON payload" });
  }

  const event = payload?.event;
  const paymentEntity = payload?.payload?.payment?.entity;
  const orderEntity = payload?.payload?.order?.entity;
  const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id;
  const razorpayPaymentId = paymentEntity?.id;

  if (!event || !razorpayOrderId) {
    return res.status(200).json({ received: true, ignored: true });
  }

  const eventId =
    (typeof req.headers["x-razorpay-event-id"] === "string" && req.headers["x-razorpay-event-id"].trim()) ||
    crypto
      .createHash("sha256")
      .update(`${event}|${razorpayOrderId}|${razorpayPaymentId || ""}`)
      .digest("hex");

  const order = await Order.findOne({ razorpayOrderId }).select("+processedWebhookEvents");
  if (!order) {
    return res.status(200).json({ received: true, matched: false });
  }

  if (order.processedWebhookEvents?.includes(eventId)) {
    return res.status(200).json({ received: true, duplicate: true });
  }

  if (event === "payment.captured" || event === "order.paid") {
    const expectedAmount = getOrderAmountPaise(order);
    const amount = paymentEntity?.amount ?? orderEntity?.amount_paid ?? orderEntity?.amount;
    const currency = paymentEntity?.currency ?? orderEntity?.currency;
    if (amount !== expectedAmount || (currency && currency !== (order.currency || "INR"))) {
      return res.status(400).json({ message: "Webhook payment amount or currency mismatch" });
    }

    if (order.status === "cancelled") {
      await Order.updateOne(
        { _id: order._id },
        {
          $set: { paymentStatus: "refund_pending", ...(razorpayPaymentId ? { razorpayPaymentId } : {}) },
          $addToSet: { processedWebhookEvents: eventId }
        }
      );
      return res.status(200).json({ received: true, refundPending: true });
    }

    await Order.updateOne(
      { _id: order._id, paymentStatus: { $ne: "paid" }, status: "pending" },
      {
        $set: {
          status: "paid",
          paymentStatus: "paid",
          paidAt: new Date(),
          ...(razorpayPaymentId ? { razorpayPaymentId } : {})
        },
        $unset: { reservationExpiresAt: "" },
        $addToSet: { processedWebhookEvents: eventId }
      }
    );
    await Cart.findOneAndDelete({ user: order.user });
    await markCouponRedeemed(order._id);
    await notifyPaymentConfirmed(order);
    return res.status(200).json({ received: true, processed: event });
  }

  if (event === "payment.failed") {
    // Never downgrade an already-paid or cancelled order (protects against out-of-order events).
    await Order.updateOne(
      { _id: order._id, paymentStatus: { $in: ["unpaid", "pending"] }, status: "pending" },
      {
        $set: { paymentStatus: "failed" },
        $addToSet: { processedWebhookEvents: eventId }
      }
    );
    return res.status(200).json({ received: true, processed: event });
  }

  await Order.updateOne({ _id: order._id }, { $addToSet: { processedWebhookEvents: eventId } });
  return res.status(200).json({ received: true, ignored: true });
}
