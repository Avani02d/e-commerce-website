import Coupon from "../models/Coupon.js";
import CouponRedemption from "../models/CouponRedemption.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Review from "../models/Review.js";
import User from "../models/User.js";

import { LOW_STOCK_THRESHOLD, lowStockRows, stockCounts } from "./inventoryService.js";

const MAX_RANGE_DAYS = 366;
const LISTED = { status: { $ne: "archived" } };

export function parseDateRange(query = {}) {
  const range = String(query.range || "30d").toLowerCase();
  const now = new Date();
  let start = new Date(now);
  let end = new Date(now);

  if (range === "today") {
    start.setUTCHours(0, 0, 0, 0);
    end.setUTCHours(23, 59, 59, 999);
    return { range, start, end };
  }
  // Whole UTC days, today included, so no day in a report is cut in half.
  const lastDays = (days) => new Date(Math.floor(now.getTime() / 86400_000) * 86400_000 - (days - 1) * 86400_000);
  if (range === "7d") return { range, start: lastDays(7), end };
  if (range === "90d") return { range, start: lastDays(90), end };
  if (range === "custom" && query.start && query.end) {
    const parsedStart = new Date(String(query.start));
    const parsedEnd = new Date(String(query.end));
    if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime())) {
      return { error: "Invalid custom start or end date" };
    }
    if (parsedStart > parsedEnd) {
      return { error: "Start date must be before end date" };
    }
    const diffDays = (parsedEnd.getTime() - parsedStart.getTime()) / 86400_000;
    if (diffDays > MAX_RANGE_DAYS) {
      return { error: `Date range cannot exceed ${MAX_RANGE_DAYS} days` };
    }
    parsedEnd.setUTCHours(23, 59, 59, 999);
    return { range: "custom", start: parsedStart, end: parsedEnd };
  }
  return { range: "30d", start: lastDays(30), end };
}

export function orderPaise(orderExpr = "$total") {
  return { $ifNull: ["$paymentAmount", { $round: [{ $multiply: [orderExpr, 100] }, 0] }] };
}

export async function getOverviewAnalytics(start, end) {
  const dateFilter = { createdAt: { $gte: start, $lte: end } };

  const [
    totalCustomers,
    orderBuckets,
    productStats,
    reviewStats,
    couponStats,
    stock
  ] = await Promise.all([
    User.countDocuments({ role: "user" }),
    Order.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          completedOrders: { $sum: { $cond: [{ $in: ["$status", ["paid", "shipped", "delivered"]] }, 1, 0] } },
          pendingOrders: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
          cancelledOrders: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
          totalDiscountPaise: { $sum: { $ifNull: ["$discountAmount", 0] } },
          orderValuePaise: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 0, orderPaise()] } },
          capturedOnlineRevenuePaise: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$paymentMethod", "razorpay"] },
                    { $eq: ["$paymentStatus", "paid"] },
                    { $ne: ["$status", "cancelled"] }
                  ]
                },
                orderPaise(),
                0
              ]
            }
          },
          simulatedCodValuePaise: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ["$paymentMethod", "cod"] }, { $ne: ["$status", "cancelled"] }] },
                orderPaise(),
                0
              ]
            }
          },
          mockPaymentValuePaise: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ["$paymentMethod", "mock"] }, { $ne: ["$status", "cancelled"] }] },
                orderPaise(),
                0
              ]
            }
          },
          razorpayTestValuePaise: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ["$paymentMethod", "razorpay_test"] }, { $ne: ["$status", "cancelled"] }] },
                orderPaise(),
                0
              ]
            }
          },
          pendingOnlineValuePaise: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $in: ["$paymentMethod", ["online", "razorpay", "razorpay_test", "mock"]] },
                    { $eq: ["$status", "pending"] },
                    { $in: ["$paymentStatus", ["unpaid", "pending"]] }
                  ]
                },
                orderPaise(),
                0
              ]
            }
          },
          cancelledOrderValuePaise: {
            $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, orderPaise(), 0] }
          },
          refundPendingValuePaise: {
            $sum: { $cond: [{ $eq: ["$paymentStatus", "refund_pending"] }, orderPaise(), 0] }
          }
        }
      }
    ]),
    Product.aggregate([
      { $match: LISTED },
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          inStockProducts: { $sum: { $cond: [{ $gt: ["$stock", 0] }, 1, 0] } }
        }
      }
    ]),
    Review.aggregate([
      { $match: { status: "published" } },
      { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } }
    ]),
    CouponRedemption.aggregate([
      { $match: { createdAt: { $gte: start, $lte: end }, status: { $in: ["reserved", "redeemed"] } } },
      { $group: { _id: null, redemptions: { $sum: 1 }, discountPaise: { $sum: "$discountAmount" } } }
    ]),
    stockCounts()
  ]);

  const o = orderBuckets[0] || {
    totalOrders: 0, completedOrders: 0, pendingOrders: 0, cancelledOrders: 0,
    totalDiscountPaise: 0, orderValuePaise: 0, capturedOnlineRevenuePaise: 0, simulatedCodValuePaise: 0,
    mockPaymentValuePaise: 0, razorpayTestValuePaise: 0, pendingOnlineValuePaise: 0,
    cancelledOrderValuePaise: 0, refundPendingValuePaise: 0
  };
  const p = productStats[0] || { totalProducts: 0, inStockProducts: 0 };
  const r = reviewStats[0] || { avg: 0, count: 0 };
  const c = couponStats[0] || { redemptions: 0, discountPaise: 0 };

  return {
    dateRange: { start, end },
    kpis: {
      totalCustomers,
      totalOrders: o.totalOrders,
      completedOrders: o.completedOrders,
      pendingOrders: o.pendingOrders,
      cancelledOrders: o.cancelledOrders,
      cancellationRate: o.totalOrders ? Math.round((o.cancelledOrders / o.totalOrders) * 1000) / 10 : 0,
      totalProducts: p.totalProducts,
      inStockProducts: p.inStockProducts,
      lowStockProducts: stock.low,
      outOfStockProducts: stock.out,
      averageRating: r.count ? Math.round(r.avg * 100) / 100 : 0,
      publishedReviews: r.count,
      totalCouponRedemptions: c.redemptions,
      totalDiscountPaise: o.totalDiscountPaise
    },
    financials: {
      currency: "INR",
      orderValuePaise: o.orderValuePaise,
      capturedOnlineRevenuePaise: o.capturedOnlineRevenuePaise,
      simulatedCodValuePaise: o.simulatedCodValuePaise,
      mockPaymentValuePaise: o.mockPaymentValuePaise,
      razorpayTestValuePaise: o.razorpayTestValuePaise,
      pendingOnlineValuePaise: o.pendingOnlineValuePaise,
      cancelledOrderValuePaise: o.cancelledOrderValuePaise,
      refundPendingValuePaise: o.refundPendingValuePaise,
      totalDiscountPaise: o.totalDiscountPaise,
      note: "Simulated COD, mock, and Razorpay test-mode totals are strictly separated from real captured Razorpay revenue."
    }
  };
}

export async function getOrdersAnalytics(start, end) {
  const dateFilter = { createdAt: { $gte: start, $lte: end } };
  const [byStatus, dailyTrend] = await Promise.all([
    Order.aggregate([
      { $match: dateFilter },
      { $group: { _id: "$status", count: { $sum: 1 }, valuePaise: { $sum: orderPaise() } } },
      { $sort: { count: -1 } }
    ]),
    Order.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          orders: { $sum: 1 },
          valuePaise: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 0, orderPaise()] } },
          cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
          capturedPaise: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ["$paymentMethod", "razorpay"] }, { $eq: ["$paymentStatus", "paid"] }, { $ne: ["$status", "cancelled"] }] },
                orderPaise(),
                0
              ]
            }
          },
          simulatedPaise: {
            $sum: {
              $cond: [
                { $and: [{ $in: ["$paymentMethod", ["cod", "mock"]] }, { $ne: ["$status", "cancelled"] }] },
                orderPaise(),
                0
              ]
            }
          }
        }
      },
      { $sort: { _id: 1 } },
      { $limit: MAX_RANGE_DAYS + 2 }
    ])
  ]);

  return {
    byStatus: byStatus.map((row) => ({ status: row._id, count: row.count, valuePaise: row.valuePaise })),
    dailyTrend: dailyTrend.map((row) => ({
      date: row._id,
      orders: row.orders,
      cancelled: row.cancelled,
      valuePaise: row.valuePaise,
      capturedPaise: row.capturedPaise,
      simulatedPaise: row.simulatedPaise
    }))
  };
}

export async function getProductAndInventoryAnalytics() {
  const [topSelling, mostViewed, lowStock, byCategory] = await Promise.all([
    Product.find(LISTED).sort({ soldCount: -1, createdAt: -1 }).limit(10).select("name category price stock soldCount viewCount ratingAverage ratingCount").lean(),
    Product.find(LISTED).sort({ viewCount: -1, createdAt: -1 }).limit(10).select("name category price stock soldCount viewCount ratingAverage ratingCount").lean(),
    lowStockRows(20),
    Product.aggregate([
      { $match: LISTED },
      {
        $group: {
          _id: "$category",
          productCount: { $sum: 1 },
          totalStock: { $sum: "$stock" },
          totalSold: { $sum: "$soldCount" },
          totalViews: { $sum: "$viewCount" }
        }
      },
      { $sort: { totalSold: -1, totalViews: -1 } }
    ])
  ]);

  return {
    lowStockThreshold: LOW_STOCK_THRESHOLD,
    topSelling,
    mostViewed,
    lowStockAlerts: lowStock.map((row) => ({ ...row, _id: row.productId })),
    byCategory: byCategory.map((c) => ({
      category: c._id,
      productCount: c.productCount,
      totalStock: c.totalStock,
      totalSold: c.totalSold,
      totalViews: c.totalViews
    }))
  };
}

export async function getCustomerAnalytics(start, end) {
  const [newRegistrations, registrationTrend, orderAgg] = await Promise.all([
    User.countDocuments({ role: "user", createdAt: { $gte: start, $lte: end } }),
    User.aggregate([
      { $match: { role: "user", createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $limit: MAX_RANGE_DAYS + 2 }
    ]),
    Order.aggregate([
      { $match: { status: { $ne: "cancelled" } } },
      { $group: { _id: "$user", orderCount: { $sum: 1 }, valuePaise: { $sum: orderPaise() } } }
    ])
  ]);

  const customersWithOrders = orderAgg.length;
  const returningCustomers = orderAgg.filter((c) => c.orderCount > 1).length;
  const totalNonCancelledOrders = orderAgg.reduce((sum, c) => sum + c.orderCount, 0);
  const totalNonCancelledValuePaise = orderAgg.reduce((sum, c) => sum + c.valuePaise, 0);

  return {
    newRegistrations,
    customersWithOrders,
    returningCustomers,
    repeatOrderRate: customersWithOrders ? Math.round((returningCustomers / customersWithOrders) * 1000) / 10 : 0,
    averageOrderValuePaise: totalNonCancelledOrders ? Math.round(totalNonCancelledValuePaise / totalNonCancelledOrders) : 0,
    registrationTrend: registrationTrend.map((r) => ({ date: r._id, count: r.count })),
    definitions: {
      returningCustomers: "Users with 2 or more non-cancelled orders.",
      averageOrderValuePaise: "Total non-cancelled order value divided by count (includes simulated orders; see Overview for captured revenue separation)."
    }
  };
}

export async function getCouponAnalytics() {
  const [coupons, activeRedemptions] = await Promise.all([
    Coupon.find().sort({ usedCount: -1, createdAt: -1 }).limit(30).lean(),
    CouponRedemption.aggregate([
      { $match: { status: { $in: ["reserved", "redeemed"] } } },
      { $group: { _id: "$coupon", count: { $sum: 1 }, totalDiscountPaise: { $sum: "$discountAmount" } } }
    ])
  ]);

  const byCoupon = new Map(activeRedemptions.map((r) => [r._id.toString(), r]));
  return coupons.map((c) => {
    const agg = byCoupon.get(c._id.toString()) || { count: 0, totalDiscountPaise: 0 };
    return {
      id: c._id.toString(),
      code: c.code,
      discountType: c.discountType,
      value: c.value,
      isActive: c.isActive,
      expiresAt: c.expiresAt,
      usedCount: c.usedCount,
      totalUsageLimit: c.totalUsageLimit,
      totalDiscountPaise: agg.totalDiscountPaise
    };
  });
}

export async function getReviewAnalytics() {
  const [byStatus, byRating] = await Promise.all([
    Review.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Review.aggregate([{ $match: { status: "published" } }, { $group: { _id: "$rating", count: { $sum: 1 } } }])
  ]);

  const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const row of byRating) {
    if (row._id >= 1 && row._id <= 5) ratingDistribution[row._id] = row.count;
  }

  return {
    byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
    ratingDistribution
  };
}

/**
 * Escapes CSV fields and neutralizes spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function rowsToCsv(headers, rows) {
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(","));
  }
  return `${lines.join("\n")}\n`;
}
