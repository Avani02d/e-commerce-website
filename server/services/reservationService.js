import mongoose from "mongoose";
import Order from "../models/Order.js";
import { restockOrderItems } from "../controllers/orderController.js";
import { releaseCouponForOrder } from "./couponService.js";

let lastReconcileAt = 0;

export function getReservationWindowMs() {
  const minutes = Number(process.env.ORDER_RESERVATION_MINUTES || 30);
  const safeMinutes = Number.isFinite(minutes) && minutes >= 1 && minutes <= 1440 ? minutes : 30;
  return safeMinutes * 60 * 1000;
}

export function resetReconcileThrottle() {
  lastReconcileAt = 0;
}

/**
 * Atomically cancels expired unpaid online orders and releases their reserved stock.
 * Confirmed COD orders never carry reservationExpiresAt and are never matched.
 * Claiming each order via findOneAndUpdate guarantees concurrent sweepers
 * cannot double-restock the same order or double-release its coupon.
 */
export async function releaseExpiredOrders({ now = new Date(), limit = 50 } = {}) {
  if (mongoose.connection.readyState !== 1) return { released: 0 };

  let released = 0;
  for (let i = 0; i < limit; i += 1) {
    const order = await Order.findOneAndUpdate(
      {
        paymentMethod: { $in: ["online", "mock", "razorpay", "razorpay_test"] },
        status: "pending",
        paymentStatus: { $in: ["unpaid", "pending", "failed"] },
        reservationExpiresAt: { $lte: now }
      },
      {
        $set: { status: "cancelled" },
        $unset: { reservationExpiresAt: "" }
      },
      { returnDocument: "after" }
    );
    if (!order) break;
    await restockOrderItems(order);
    await releaseCouponForOrder(order._id);
    released += 1;
  }

  return { released };
}

/**
 * Opportunistic, throttled reconciliation for serverless environments where
 * persistent setInterval() loops are unavailable. Never throws to callers.
 */
export async function reconcileExpiredOrdersIfDue({ minIntervalMs = 60_000, limit = 25 } = {}) {
  if (mongoose.connection.readyState !== 1) return { released: 0, skipped: true };
  const nowMs = Date.now();
  if (nowMs - lastReconcileAt < minIntervalMs) {
    return { released: 0, skipped: true };
  }
  lastReconcileAt = nowMs;
  try {
    return await releaseExpiredOrders({ now: new Date(nowMs), limit });
  } catch (error) {
    console.error("[reservation] Opportunistic reconciliation failed:", error.message);
    return { released: 0, error: true };
  }
}
