import Order from "../models/Order.js";
import Product from "../models/Product.js";
import { recordAudit } from "../services/auditService.js";
import { stockRows } from "../services/inventoryService.js";
import {
  getCouponAnalytics,
  getCustomerAnalytics,
  getOrdersAnalytics,
  getOverviewAnalytics,
  getProductAndInventoryAnalytics,
  getReviewAnalytics,
  parseDateRange,
  rowsToCsv
} from "../services/analyticsService.js";

const EXPORT_LIMIT = 10_000;

function resolveRangeOrError(req, res) {
  const parsed = parseDateRange(req.query);
  if (parsed.error) {
    res.status(400).json({ message: parsed.error });
    return null;
  }
  return parsed;
}

export async function overview(req, res) {
  const range = resolveRangeOrError(req, res);
  if (!range) return;
  res.json(await getOverviewAnalytics(range.start, range.end));
}

export async function orders(req, res) {
  const range = resolveRangeOrError(req, res);
  if (!range) return;
  res.json(await getOrdersAnalytics(range.start, range.end));
}

export async function revenue(req, res) {
  const range = resolveRangeOrError(req, res);
  if (!range) return;
  const data = await getOverviewAnalytics(range.start, range.end);
  res.json({ dateRange: data.dateRange, financials: data.financials });
}

export async function products(_req, res) {
  res.json(await getProductAndInventoryAnalytics());
}

export async function inventory(_req, res) {
  const data = await getProductAndInventoryAnalytics();
  res.json({ lowStockThreshold: data.lowStockThreshold, lowStockAlerts: data.lowStockAlerts, byCategory: data.byCategory });
}

export async function customers(req, res) {
  const range = resolveRangeOrError(req, res);
  if (!range) return;
  res.json(await getCustomerAnalytics(range.start, range.end));
}

export async function coupons(_req, res) {
  res.json(await getCouponAnalytics());
}

export async function reviews(_req, res) {
  res.json(await getReviewAnalytics());
}

export async function exportCsv(req, res) {
  const range = resolveRangeOrError(req, res);
  if (!range) return;
  const report = String(req.query?.report || "orders").toLowerCase();

  let csv = "";
  let filename = `shopwise-${report}.csv`;

  if (report === "orders") {
    const list = await Order.find({ createdAt: { $gte: range.start, $lte: range.end } })
      .sort({ createdAt: -1 })
      .limit(EXPORT_LIMIT)
      .select("_id status paymentMethod paymentStatus subtotal discountAmount total couponCode createdAt")
      .lean();
    csv = rowsToCsv(
      ["OrderRef", "Date", "Status", "PaymentMethod", "PaymentStatus", "RevenueType", "CouponCode", "DiscountINR", "TotalINR"],
      list.map((o) => [
        o._id.toString().slice(-8).toUpperCase(),
        new Date(o.createdAt).toISOString().slice(0, 10),
        o.status,
        o.paymentMethod,
        o.paymentStatus,
        o.paymentMethod === "razorpay" && o.paymentStatus === "paid" && o.status !== "cancelled" ? "captured" : "simulated_or_unpaid",
        o.couponCode || "",
        ((o.discountAmount || 0) / 100).toFixed(2),
        Number(o.total || 0).toFixed(2)
      ])
    );
  } else if (report === "inventory") {
    const list = await Product.aggregate([...stockRows({ status: { $ne: "archived" } }), { $sort: { name: 1, variantName: 1 } }, { $limit: EXPORT_LIMIT }]);
    csv = rowsToCsv(
      ["ProductName", "Option", "SKU", "Category", "PriceINR", "Stock", "LowStockLevel", "State"],
      list.map((r) => [r.name, r.variantName, r.sku, r.category, Number(r.price || 0).toFixed(2), r.stock, r.threshold, r.state])
    );
  } else if (report === "products") {
    const list = await Product.find({ status: { $ne: "archived" } }).sort({ name: 1 }).limit(EXPORT_LIMIT).lean();
    csv = rowsToCsv(
      ["ProductName", "Category", "PriceINR", "Stock", "SoldCount", "ViewCount", "RatingAverage", "RatingCount"],
      list.map((p) => [
        p.name,
        p.category,
        Number(p.price || 0).toFixed(2),
        p.stock ?? 0,
        p.soldCount ?? 0,
        p.viewCount ?? 0,
        p.ratingAverage ?? 0,
        p.ratingCount ?? 0
      ])
    );
  } else if (report === "coupons") {
    const list = await getCouponAnalytics();
    csv = rowsToCsv(
      ["Code", "Type", "Value", "Active", "UsedCount", "UsageLimit", "TotalDiscountINR"],
      list.map((c) => [
        c.code,
        c.discountType,
        c.discountType === "fixed" ? (c.value / 100).toFixed(2) : `${c.value}%`,
        c.isActive ? "yes" : "no",
        c.usedCount,
        c.totalUsageLimit ?? "unlimited",
        (c.totalDiscountPaise / 100).toFixed(2)
      ])
    );
  } else {
    return res.status(400).json({ message: 'report must be "orders", "products", "inventory", or "coupons"' });
  }

  await recordAudit(req, { action: "report.export", entityType: "report", summary: `Exported the ${report} report` });
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(csv);
}
