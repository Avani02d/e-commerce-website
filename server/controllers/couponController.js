import mongoose from "mongoose";
import Coupon from "../models/Coupon.js";
import Product, { ON_SALE } from "../models/Product.js";
import CouponRedemption from "../models/CouponRedemption.js";
import { diffFields, recordAudit } from "../services/auditService.js";
import { sellable } from "../services/inventoryService.js";
import { evaluateCoupon, normalizeCouponCode } from "../services/couponService.js";

function pickCouponPayload(body, { partial = false, current = null } = {}) {
  if (!body || typeof body !== "object") return { error: "Invalid coupon payload" };
  const data = {};

  if (!partial || body.code !== undefined) {
    const code = normalizeCouponCode(body.code);
    if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
      return { error: "Coupon code must be 3-32 alphanumeric characters (dashes/underscores allowed)" };
    }
    data.code = code;
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string" || body.description.length > 240) {
      return { error: "Description must be up to 240 characters" };
    }
    data.description = body.description.trim();
  }

  if (!partial || body.discountType !== undefined) {
    if (!["percentage", "fixed"].includes(body.discountType)) {
      return { error: 'discountType must be "percentage" or "fixed"' };
    }
    data.discountType = body.discountType;
  }

  const effectiveType = data.discountType || current?.discountType;
  // A new type also needs its value checked: 500 is fine as an amount but not as a percentage.
  if (!partial || body.value !== undefined || data.discountType) {
    const value = Number(body.value ?? current?.value);
    if (!Number.isFinite(value) || value < 1) {
      return { error: "Coupon value must be a positive number" };
    }
    if (effectiveType === "percentage" && value > 100) {
      return { error: "Percentage discount cannot exceed 100" };
    }
    // Note: admins enter fixed values in rupees in API? Keep explicit: API accepts valueInPaise or value (paise for fixed).
    data.value = effectiveType === "fixed" ? Math.round(value) : value;
  }

  if (body.minOrderAmount !== undefined) {
    const min = Number(body.minOrderAmount);
    if (!Number.isInteger(min) || min < 0) return { error: "minOrderAmount must be a non-negative integer (paise)" };
    data.minOrderAmount = min;
  }

  if (body.maxDiscountAmount !== undefined) {
    if (body.maxDiscountAmount === null || body.maxDiscountAmount === "") {
      data.maxDiscountAmount = null;
    } else {
      const max = Number(body.maxDiscountAmount);
      if (!Number.isInteger(max) || max < 0) return { error: "maxDiscountAmount must be a non-negative integer (paise)" };
      data.maxDiscountAmount = max;
    }
  }

  if (body.startsAt !== undefined) {
    const d = new Date(body.startsAt);
    if (Number.isNaN(d.getTime())) return { error: "Invalid startsAt date" };
    data.startsAt = d;
  }

  if (!partial || body.expiresAt !== undefined) {
    const d = new Date(body.expiresAt);
    if (Number.isNaN(d.getTime())) return { error: "A valid expiresAt date is required" };
    data.expiresAt = d;
  }

  if (body.isActive !== undefined) {
    data.isActive = Boolean(body.isActive);
  }

  if (body.totalUsageLimit !== undefined) {
    if (body.totalUsageLimit === null || body.totalUsageLimit === "") {
      data.totalUsageLimit = null;
    } else {
      const limit = Number(body.totalUsageLimit);
      if (!Number.isInteger(limit) || limit < 1) return { error: "totalUsageLimit must be a positive integer" };
      data.totalUsageLimit = limit;
    }
  }

  if (body.perUserUsageLimit !== undefined) {
    const limit = Number(body.perUserUsageLimit);
    if (!Number.isInteger(limit) || limit < 1) return { error: "perUserUsageLimit must be a positive integer" };
    data.perUserUsageLimit = limit;
  }

  if (body.applicableCategories !== undefined) {
    if (!Array.isArray(body.applicableCategories) || body.applicableCategories.some((c) => typeof c !== "string")) {
      return { error: "applicableCategories must be an array of strings" };
    }
    data.applicableCategories = [...new Set(body.applicableCategories.map((c) => c.trim()).filter(Boolean))];
  }

  if (body.applicableProducts !== undefined) {
    if (
      !Array.isArray(body.applicableProducts) ||
      body.applicableProducts.some((id) => !mongoose.isValidObjectId(id))
    ) {
      return { error: "applicableProducts must contain valid product IDs" };
    }
    data.applicableProducts = body.applicableProducts;
  }

  const starts = data.startsAt || current?.startsAt;
  const ends = data.expiresAt || current?.expiresAt;
  if (starts && ends && new Date(starts) >= new Date(ends)) return { error: "The end date must be after the start date" };

  return { data };
}

export async function validateCoupon(req, res) {
  const { code, items } = req.body || {};
  if (!Array.isArray(items) || !items.length) {
    return res.status(400).json({ message: "At least one cart item is required to validate a coupon" });
  }

  const productIds = items.map((item) => String(item?.product || item?.productId || "").trim());
  if (productIds.some((id) => !mongoose.isValidObjectId(id))) {
    return res.status(400).json({ message: "Every item must reference a valid product" });
  }

  const products = await Product.find({ _id: { $in: productIds }, ...ON_SALE }).lean();
  const byId = new Map(products.map((p) => [p._id.toString(), p]));
  const authoritativeItems = [];

  for (const item of items) {
    const id = String(item.product || item.productId).trim();
    const product = byId.get(id);
    const quantity = Number(item.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({ message: "Invalid cart item in coupon validation" });
    }
    const choice = sellable(product, item.variant ? String(item.variant) : null);
    if (choice.error) return res.status(400).json({ message: choice.error });
    authoritativeItems.push({
      product: id,
      category: product.category,
      pricePaise: Math.round(choice.price * 100),
      quantity
    });
  }

  const result = await evaluateCoupon({ code, items: authoritativeItems, userId: req.user.id });
  if (!result.valid) {
    return res.status(result.status || 400).json({ message: result.message });
  }

  res.json({
    valid: true,
    code: result.code,
    description: result.coupon.description,
    discountType: result.coupon.discountType,
    subtotal: result.subtotalPaise / 100,
    subtotalPaise: result.subtotalPaise,
    discount: result.discountPaise / 100,
    discountPaise: result.discountPaise,
    finalTotal: result.finalTotalPaise / 100,
    finalTotalPaise: result.finalTotalPaise
  });
}

export async function listCouponsAdmin(_req, res) {
  const coupons = await Coupon.find().sort({ createdAt: -1 }).lean();
  const chosen = await Product.find({ _id: { $in: coupons.flatMap((c) => c.applicableProducts || []) } }).select("name").lean();
  const names = new Map(chosen.map((p) => [String(p._id), { _id: String(p._id), name: p.name }]));
  res.json(coupons.map((c) => ({ ...c, products: (c.applicableProducts || []).map((id) => names.get(String(id))).filter(Boolean) })));
}

export async function createCouponAdmin(req, res) {
  const { data, error } = pickCouponPayload(req.body, { partial: false });
  if (error) return res.status(400).json({ message: error });
  const coupon = await Coupon.create(data);
  await recordAudit(req, { action: "coupon.create", entityType: "coupon", entityId: coupon._id, summary: `Created coupon ${coupon.code}` });
  res.status(201).json(coupon);
}

export async function updateCouponAdmin(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid coupon identifier" });
  }
  const current = await Coupon.findById(req.params.id).lean();
  if (!current) return res.status(404).json({ message: "Coupon not found" });
  const { data, error } = pickCouponPayload(req.body, { partial: true, current });
  if (error) return res.status(400).json({ message: error });
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, { $set: data }, { returnDocument: "after", runValidators: true });
  if (!coupon) return res.status(404).json({ message: "Coupon not found" });
  await recordAudit(req, {
    action: "coupon.update", entityType: "coupon", entityId: coupon._id, summary: `Edited coupon ${coupon.code}`,
    changes: diffFields(current, coupon.toObject(), Object.keys(data))
  });
  res.json(coupon);
}

export async function toggleCouponAdmin(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid coupon identifier" });
  }
  const coupon = await Coupon.findById(req.params.id);
  if (!coupon) return res.status(404).json({ message: "Coupon not found" });
  coupon.isActive = typeof req.body?.isActive === "boolean" ? req.body.isActive : !coupon.isActive;
  await coupon.save();
  await recordAudit(req, { action: "coupon.toggle", entityType: "coupon", entityId: coupon._id, summary: `${coupon.isActive ? "Enabled" : "Disabled"} coupon ${coupon.code}` });
  res.json(coupon);
}

export async function deleteCouponAdmin(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid coupon identifier" });
  }
  // Orders and reports refer to used coupons, so those can only be switched off.
  if (await CouponRedemption.exists({ coupon: req.params.id })) {
    return res.status(409).json({ message: "This coupon has been used in an order. Disable it instead" });
  }
  const coupon = await Coupon.findOneAndDelete({ _id: req.params.id, usedCount: 0 });
  if (!coupon) {
    const exists = await Coupon.exists({ _id: req.params.id });
    return res.status(exists ? 409 : 404).json({ message: exists ? "This coupon is being used right now. Disable it instead" : "Coupon not found" });
  }
  await recordAudit(req, { action: "coupon.delete", entityType: "coupon", entityId: coupon._id, summary: `Deleted coupon ${coupon.code}` });
  res.json({ deleted: true });
}
