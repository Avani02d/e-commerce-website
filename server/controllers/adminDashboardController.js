import AuditLog from "../models/AuditLog.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Review from "../models/Review.js";
import User from "../models/User.js";
import { getOrdersAnalytics, getOverviewAnalytics } from "../services/analyticsService.js";
import { getEmailMode } from "../services/emailService.js";
import { lowStockRows, stockCounts } from "../services/inventoryService.js";
import { contains, oneOf, pageParams, pagination, textParam } from "../services/queryHelpers.js";
import { WAITING } from "../services/reviewService.js";
import { reconcileExpiredOrdersIfDue } from "../services/reservationService.js";

const DAY = 86400_000;
const sumOf = (overview) => {
  const f = overview.financials;
  return { revenuePaise: f.capturedOnlineRevenuePaise, orderValuePaise: f.orderValuePaise, orders: overview.kpis.totalOrders - overview.kpis.cancelledOrders };
};

/** Everything the dashboard shows, in one request. Totals are all-time; the trend covers the chosen days. */
export async function dashboard(req, res) {
  await reconcileExpiredOrdersIfDue();
  const days = Number(oneOf(req.query?.days, ["7", "30", "90"], "30"));
  const end = new Date();
  // Whole UTC days, today included, so the first bar is never a partial day.
  const start = new Date(Math.floor(end.getTime() / DAY) * DAY - (days - 1) * DAY);
  const previousStart = new Date(start.getTime() - days * DAY);

  const [allTime, period, previous, orders, customers, newCustomers, products, stock, lowStock, recentOrders, waitingReviews, waitingCount, ordersToHandle, refundsPending] =
    await Promise.all([
      getOverviewAnalytics(new Date(0), end),
      getOverviewAnalytics(start, end),
      getOverviewAnalytics(previousStart, new Date(start.getTime() - 1)),
      getOrdersAnalytics(start, end),
      User.countDocuments({ role: "user" }),
      User.countDocuments({ role: "user", createdAt: { $gte: start } }),
      Product.countDocuments({ status: { $ne: "archived" } }),
      stockCounts(),
      lowStockRows(6),
      Order.find().sort({ createdAt: -1 }).limit(6).populate("user", "name email").select("user total status paymentStatus paymentMethod createdAt").lean(),
      Review.find(WAITING).sort({ createdAt: -1 }).limit(5).populate("user", "name").populate("product", "name").select("rating title body status createdAt user product").lean(),
      Review.countDocuments(WAITING),
      // Unpaid online orders wait for the shopper, not for the shop.
      Order.countDocuments({ $or: [{ status: "paid" }, { status: "pending", paymentMethod: "cod" }] }),
      Order.countDocuments({ paymentStatus: "refund_pending" })
    ]);

  const byDay = new Map(orders.dailyTrend.map((d) => [d.date, d]));
  const trend = Array.from({ length: days }, (_, i) => {
    const date = new Date(start.getTime() + i * DAY).toISOString().slice(0, 10);
    const day = byDay.get(date);
    return { date, orders: day ? day.orders - day.cancelled : 0, valuePaise: day?.valuePaise || 0, revenuePaise: day?.capturedPaise || 0 };
  });

  res.json({
    days,
    totals: { ...sumOf(allTime), customers, products },
    period: { ...sumOf(period), newCustomers },
    previous: sumOf(previous),
    trend, stock, lowStock, recentOrders,
    reviews: { waiting: waitingCount, items: waitingReviews },
    todo: { orders: ordersToHandle, refunds: refundsPending, reviews: waitingCount, stock: stock.low + stock.out }
  });
}

function emailsSent() {
  try {
    return getEmailMode() === "live";
  } catch {
    return false; // With invalid settings nothing is sent.
  }
}

/** Counts beside the navigation links, and whether customers really get emails. */
export async function todoCounts(_req, res) {
  const [orders, reviews, stock] = await Promise.all([
    Order.countDocuments({ $or: [{ status: "paid" }, { status: "pending", paymentMethod: "cod" }, { paymentStatus: "refund_pending" }] }),
    Review.countDocuments(WAITING),
    stockCounts()
  ]);
  res.json({ orders, reviews, inventory: stock.low + stock.out, emailsSent: emailsSent() });
}

export async function listActivity(req, res) {
  const query = req.query || {};
  const paging = pageParams(query, { limit: 25 });
  const filter = {};
  const type = oneOf(query.type, AuditLog.schema.path("entityType").enumValues);
  if (type) filter.entityType = type;
  const q = textParam(query.q);
  if (q) filter.$or = [{ summary: contains(q) }, { actorEmail: contains(q) }];
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip(paging.skip).limit(paging.limit).lean(),
    AuditLog.countDocuments(filter)
  ]);
  res.json({ items, pagination: pagination(paging, total) });
}
