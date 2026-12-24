import mongoose from "mongoose";
import Order from "../models/Order.js";
import { restockOrderItems } from "../controllers/orderController.js";
import { releaseCouponForOrder } from "./couponService.js";

export function getReservationWindowMs() {
  const minutes = Number(process.env.ORDER_RESERVATION_MINUTES || 30);
  const safeMinutes = Number.isFinite(minutes) && minutes >= 1 && minutes <= 1440 ? minutes : 30;
  return safeMinutes * 60 * 1000;
}

/**
 * Atomically cancels expired unpaid orders and releases their reserved stock.
 * Claiming each order via findOneAndUpdate guarantees concurrent sweepers
 * cannot double-restock the same order.
 */
export async function releaseExpiredOrders({ now = new Date(), limit = 50 } = {}) {
  if (mongoose.connection.readyState !== 1) return { released: 0 };

  let released = 0;
  for (let i = 0; i < limit; i += 1) {
    const order = await Order.findOneAndUpdate(
      {
        paymentMethod: { $in: ["online", "mock", "razorpay"] },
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
