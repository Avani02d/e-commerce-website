import mongoose from "mongoose";
import Coupon from "../models/Coupon.js";
import CouponRedemption from "../models/CouponRedemption.js";

export function normalizeCouponCode(raw) {
  if (typeof raw !== "string") return "";
  return raw.trim().toUpperCase();
}

/**
 * Evaluates a coupon strictly using integer-paise math against authoritative product items.
 * items: [{ product: string, category: string, pricePaise: number, quantity: number }]
 */
export async function evaluateCoupon({ code, items, userId, now = new Date() }) {
  const normalized = normalizeCouponCode(code);
  if (!normalized) {
    return { valid: false, status: 400, message: "Coupon code is required" };
  }

  const coupon = await Coupon.findOne({ code: normalized }).lean();
  if (!coupon) {
    return { valid: false, status: 404, message: "Invalid coupon code" };
  }
  if (!coupon.isActive) {
    return { valid: false, status: 400, message: "This coupon is currently inactive" };
  }
  if (coupon.startsAt && new Date(coupon.startsAt).getTime() > now.getTime()) {
    return { valid: false, status: 400, message: "This coupon is not active yet" };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= now.getTime()) {
    return { valid: false, status: 400, message: "This coupon has expired" };
  }
  if (coupon.totalUsageLimit !== null && coupon.usedCount >= coupon.totalUsageLimit) {
    return { valid: false, status: 409, message: "This coupon has reached its usage limit" };
  }

  if (userId && mongoose.isValidObjectId(userId)) {
    const userUses = await CouponRedemption.countDocuments({
      coupon: coupon._id,
      user: userId,
      status: { $in: ["reserved", "redeemed"] }
    });
    if (userUses >= (coupon.perUserUsageLimit || 1)) {
      return { valid: false, status: 409, message: "You have already used this coupon the maximum number of times" };
    }
  }

  const subtotalPaise = items.reduce((sum, item) => sum + item.pricePaise * item.quantity, 0);
  if (subtotalPaise < (coupon.minOrderAmount || 0)) {
    const minRupees = ((coupon.minOrderAmount || 0) / 100).toLocaleString("en-IN");
    return { valid: false, status: 400, message: `Minimum order of ₹${minRupees} required for this coupon` };
  }

  const catSet = new Set((coupon.applicableCategories || []).map((c) => c.toLowerCase()));
  const prodSet = new Set((coupon.applicableProducts || []).map((id) => String(id)));
  const hasScope = catSet.size > 0 || prodSet.size > 0;

  const eligibleSubtotalPaise = items.reduce((sum, item) => {
    if (!hasScope) return sum + item.pricePaise * item.quantity;
    const matchCat = catSet.size > 0 && catSet.has(String(item.category || "").toLowerCase());
    const matchProd = prodSet.size > 0 && prodSet.has(String(item.product));
    return matchCat || matchProd ? sum + item.pricePaise * item.quantity : sum;
  }, 0);

  if (eligibleSubtotalPaise < 1) {
    return { valid: false, status: 400, message: "This coupon does not apply to any items in your cart" };
  }

  let discountPaise = 0;
  if (coupon.discountType === "percentage") {
    discountPaise = Math.floor((eligibleSubtotalPaise * coupon.value) / 100);
  } else {
    discountPaise = Math.round(coupon.value);
  }

  if (coupon.maxDiscountAmount !== null && coupon.maxDiscountAmount >= 0) {
    discountPaise = Math.min(discountPaise, coupon.maxDiscountAmount);
  }
  // Never exceed eligible subtotal or total order subtotal (no negative totals).
  discountPaise = Math.max(0, Math.min(discountPaise, eligibleSubtotalPaise, subtotalPaise));
  const finalTotalPaise = subtotalPaise - discountPaise;

  return {
    valid: true,
    coupon,
    code: coupon.code,
    subtotalPaise,
    discountPaise,
    finalTotalPaise
  };
}

/**
 * Atomically reserves one coupon slot using a guarded $inc on Coupon.usedCount
 * and records a unique-per-order CouponRedemption document.
 */
export async function reserveCouponForOrder({ coupon, userId, orderId, discountPaise }) {
  const userUses = await CouponRedemption.countDocuments({
    coupon: coupon._id,
    user: userId,
    status: { $in: ["reserved", "redeemed"] }
  });
  if (userUses >= (coupon.perUserUsageLimit || 1)) {
    return { ok: false, message: "You have already reached the usage limit for this coupon" };
  }

  const filter = {
    _id: coupon._id,
    isActive: true,
    expiresAt: { $gt: new Date() },
    ...(coupon.totalUsageLimit !== null ? { usedCount: { $lt: coupon.totalUsageLimit } } : {})
  };

  const incremented = await Coupon.findOneAndUpdate(
    filter,
    { $inc: { usedCount: 1 } },
    { returnDocument: "after" }
  );
  if (!incremented) {
    return { ok: false, message: "Coupon is no longer available or usage limit reached" };
  }

  try {
    await CouponRedemption.create({
      coupon: coupon._id,
      user: userId,
      order: orderId,
      discountAmount: discountPaise,
      status: "reserved"
    });
    return { ok: true };
  } catch (error) {
    await Coupon.updateOne({ _id: coupon._id, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
    throw error;
  }
}

export async function markCouponRedeemed(orderId) {
  if (!mongoose.isValidObjectId(orderId)) return;
  await CouponRedemption.updateOne(
    { order: orderId, status: "reserved" },
    { $set: { status: "redeemed" } }
  );
}

/**
 * Atomically releases a reserved/redeemed coupon for a cancelled or expired order
 * at most once. Concurrent calls cannot double-decrement Coupon.usedCount.
 */
export async function releaseCouponForOrder(orderId) {
  if (!mongoose.isValidObjectId(orderId)) return { released: false };
  const redemption = await CouponRedemption.findOneAndUpdate(
    { order: orderId, status: { $in: ["reserved", "redeemed"] } },
    { $set: { status: "released" } },
    { returnDocument: "after" }
  );
  if (!redemption) return { released: false };

  await Coupon.updateOne(
    { _id: redemption.coupon, usedCount: { $gt: 0 } },
    { $inc: { usedCount: -1 } }
  );
  return { released: true };
}
