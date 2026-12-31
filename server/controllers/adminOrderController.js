import mongoose from "mongoose";
import Order from "../models/Order.js";
import User from "../models/User.js";
import { orderPaise } from "../services/analyticsService.js";
import { recordAudit } from "../services/auditService.js";
import { nextStatuses } from "../services/orderStatus.js";
import { contains, oneOf, pageParams, pagination, textParam } from "../services/queryHelpers.js";
import { reconcileExpiredOrdersIfDue } from "../services/reservationService.js";

const STATUSES = ["pending", "paid", "shipped", "delivered", "cancelled"];
const PAYMENT_STATUSES = ["unpaid", "pending", "paid", "failed", "refund_pending", "refunded"];
const SORTS = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, "total-high": { total: -1 }, "total-low": { total: 1 } };

export async function listAdminOrders(req, res) {
  await reconcileExpiredOrdersIfDue();
  const query = req.query || {};
  const paging = pageParams(query);
  const filter = {};

  const payment = oneOf(query.payment, PAYMENT_STATUSES);
  const method = oneOf(query.method, ["cod", "online"]);
  if (payment) filter.paymentStatus = payment;
  if (method) filter.paymentMethod = method === "cod" ? "cod" : { $ne: "cod" };
  for (const [param, op, time] of [["from", "$gte", "T00:00:00.000Z"], ["to", "$lte", "T23:59:59.999Z"]]) {
    const day = textParam(query[param], 10);
    if (!day) continue;
    const date = new Date(`${day}${time}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(date.getTime())) return res.status(400).json({ message: "Dates must look like 2026-01-31" });
    filter.createdAt = { ...filter.createdAt, [op]: date };
  }
  const q = textParam(query.q).replace(/^#/, "");
  if (q) {
    const users = await User.find({ $or: [{ email: contains(q) }, { name: contains(q) }] }).select("_id").limit(500).lean();
    filter.$or = [
      { user: { $in: users.map((u) => u._id) } },
      { "items.name": contains(q) },
      ...(/^[a-f0-9]{4,24}$/i.test(q) ? [{ $expr: { $regexMatch: { input: { $toString: "$_id" }, regex: `${q.toLowerCase()}$` } } }] : [])
    ];
  }

  const status = oneOf(query.status, STATUSES);
  const listed = status ? { ...filter, status } : filter;
  const [orders, total, groups] = await Promise.all([
    Order.find(listed).populate("user", "name email").sort({ ...SORTS[oneOf(query.sort, Object.keys(SORTS), "newest")], _id: -1 }).skip(paging.skip).limit(paging.limit).lean(),
    Order.countDocuments(listed),
    Order.aggregate([{ $match: filter }, { $group: { _id: "$status", count: { $sum: 1 }, valuePaise: { $sum: orderPaise() } } }])
  ]);
  const counts = Object.fromEntries(STATUSES.map((s) => [s, groups.find((g) => g._id === s)?.count || 0]));
  res.json({
    items: orders.map((order) => ({ ...order, nextStatuses: nextStatuses(order) })),
    pagination: pagination(paging, total),
    counts: { all: groups.reduce((sum, g) => sum + g.count, 0), ...counts },
    valuePaise: groups.filter((g) => g._id !== "cancelled").reduce((sum, g) => sum + g.valuePaise, 0)
  });
}

/** Notes that a refund was made with the payment provider. It does not move money itself. */
export async function markRefunded(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order identifier" });
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, paymentStatus: "refund_pending" },
    { $set: { paymentStatus: "refunded", refundedAt: new Date() } },
    { returnDocument: "after" }
  ).populate("user", "name email").lean();
  if (!order) return res.status(409).json({ message: "Only orders with a pending refund can be marked as refunded" });
  await recordAudit(req, {
    action: "order.refund", entityType: "order", entityId: order._id, summary: `Marked order #${String(order._id).slice(-8)} as refunded`,
    changes: { paymentStatus: { from: "refund_pending", to: "refunded" } }
  });
  res.json({ ...order, nextStatuses: nextStatuses(order) });
}
