import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import Order from "../models/Order.js";
import Review from "../models/Review.js";
import User from "../models/User.js";
import { orderPaise } from "../services/analyticsService.js";
import { recordAudit } from "../services/auditService.js";
import { contains, oneOf, pageParams, pagination, textParam } from "../services/queryHelpers.js";

const SORTS = {
  newest: { createdAt: -1 }, oldest: { createdAt: 1 }, name: { name: 1 }, "most-orders": { orderCount: -1 }, "highest-value": { valuePaise: -1 }
};
// Listed one by one, so a field added to User later never leaks by default.
const PUBLIC = { name: 1, email: 1, role: 1, authProvider: 1, emailVerified: 1, createdAt: 1 };

const orderTotals = [
  { $lookup: { from: Order.collection.name, localField: "_id", foreignField: "user", as: "orders", pipeline: [
    { $group: {
      _id: null, count: { $sum: 1 }, last: { $max: "$createdAt" },
      valuePaise: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 0, orderPaise()] } }
    } }
  ] } },
  { $set: { totals: { $first: "$orders" } } },
  { $set: { orderCount: { $ifNull: ["$totals.count", 0] }, valuePaise: { $ifNull: ["$totals.valuePaise", 0] }, lastOrderAt: { $ifNull: ["$totals.last", null] } } }
];
const shape = { $project: { ...PUBLIC, orderCount: 1, valuePaise: 1, lastOrderAt: 1 } };

export async function listCustomers(req, res) {
  const query = req.query || {};
  const paging = pageParams(query);
  const filter = {};
  const q = textParam(query.q);
  if (q) filter.$or = [{ name: contains(q) }, { email: contains(q) }];
  const role = oneOf(query.role, ["user", "admin"]);
  const activity = oneOf(query.activity, ["ordered", "never"]);
  const listed = role ? { ...filter, role } : filter;
  const sortKey = oneOf(query.sort, Object.keys(SORTS), "newest");
  const sort = { $sort: { ...SORTS[sortKey], _id: 1 } };
  const page = [{ $skip: paging.skip }, { $limit: paging.limit }];
  const byActivity = activity ? [{ $match: { orderCount: activity === "ordered" ? { $gt: 0 } : 0 } }] : [];
  // Totals are only worked out for everybody when the filter or sorting needs them.
  const needsTotals = Boolean(activity) || ["most-orders", "highest-value"].includes(sortKey);

  const [items, total, users, admins] = await Promise.all([
    User.aggregate(needsTotals
      ? [{ $match: listed }, ...orderTotals, ...byActivity, sort, ...page, shape]
      : [{ $match: listed }, sort, ...page, ...orderTotals, shape]).collation({ locale: "en" }),
    activity
      ? User.aggregate([{ $match: listed }, ...orderTotals, ...byActivity, { $count: "n" }]).then(([row]) => row?.n || 0)
      : User.countDocuments(listed),
    User.countDocuments({ ...filter, role: "user" }),
    User.countDocuments({ ...filter, role: "admin" })
  ]);
  res.json({ items, pagination: pagination(paging, total), counts: { all: users + admins, user: users, admin: admins } });
}

export async function getCustomer(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid customer identifier" });
  const _id = new mongoose.Types.ObjectId(req.params.id);
  const [[customer], reviewCount, statuses, address, adminCount] = await Promise.all([
    User.aggregate([{ $match: { _id } }, ...orderTotals, shape]),
    Review.countDocuments({ user: _id }),
    Order.aggregate([{ $match: { user: _id } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    Order.findOne({ user: _id }).sort({ createdAt: -1 }).select("shippingAddress").lean(),
    User.countDocuments({ role: "admin" })
  ]);
  if (!customer) return res.status(404).json({ message: "Customer not found" });
  res.json({
    ...customer, reviewCount,
    ordersByStatus: Object.fromEntries(statuses.map((s) => [s._id, s.count])),
    lastAddress: address?.shippingAddress || null,
    isYou: String(_id) === req.user.id,
    isLastAdmin: customer.role === "admin" && adminCount <= 1
  });
}

export async function listCustomerOrders(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid customer identifier" });
  const paging = pageParams(req.query, { limit: 10 });
  const filter = { user: req.params.id };
  const [items, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).select("items total status paymentStatus paymentMethod createdAt").lean(),
    Order.countDocuments(filter)
  ]);
  res.json({ items, pagination: pagination(paging, total) });
}

/**
 * Gives or removes administrator access. A stolen session is not enough: the administrator's own
 * password is asked for again. Nobody can change their own role, and one administrator always stays.
 */
export async function changeRole(req, res) {
  const { role, password } = req.body || {};
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid customer identifier" });
  if (!["user", "admin"].includes(role)) return res.status(400).json({ message: "Role must be user or admin" });
  if (req.params.id.toLowerCase() === req.user.id.toLowerCase()) {
    return res.status(409).json({ message: "You cannot change your own role. Ask another administrator" });
  }
  if (typeof password !== "string" || !password || password.length > 128) return res.status(400).json({ message: "Enter your own password to confirm" });

  const actor = await User.findById(req.user.id).select("+password").lean();
  if (!actor?.password) {
    return res.status(403).json({ message: "Your account signs in with Google only. Set a password first to manage roles" });
  }
  const target = await User.findById(req.params.id).select("name email role").lean();
  if (!target) return res.status(404).json({ message: "Customer not found" });
  if (!(await bcrypt.compare(password, actor.password))) {
    await recordAudit(req, { action: "customer.role_denied", entityType: "customer", entityId: target._id, summary: `Wrong password when changing the role of ${target.email}` });
    return res.status(403).json({ message: "That password is not correct" });
  }
  if (target.role === role) return res.status(409).json({ message: role === "admin" ? "This person is already an administrator" : "This person is not an administrator" });

  const changed = await User.findOneAndUpdate({ _id: target._id, role: target.role }, { $set: { role } }, { returnDocument: "after" }).select("name email role").lean();
  if (!changed) return res.status(409).json({ message: "This role was changed meanwhile. Reload the page" });
  // Checked after the write: two administrators removing each other at the same moment both land here.
  if (role === "user" && !(await User.exists({ role: "admin" }))) {
    await User.updateOne({ _id: target._id }, { $set: { role: "admin" } });
    return res.status(409).json({ message: "The shop needs at least one administrator" });
  }
  await recordAudit(req, {
    action: "customer.role", entityType: "customer", entityId: target._id,
    summary: role === "admin" ? `Made ${target.email} an administrator` : `Removed administrator access from ${target.email}`,
    changes: { role: { from: target.role, to: role } }
  });
  res.json(changed);
}
