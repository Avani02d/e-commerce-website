import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminSidebar from "./AdminSidebar.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { analyticsApi } from "../../services/api";

function paiseToInr(paise) {
  const num = Number(paise || 0) / 100;
  return `₹${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const PRESETS = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
  { key: "custom", label: "Custom" }
];

function TrendChart({ series }) {
  if (!series?.length) {
    return <p className="lede">No order trend data in this date range.</p>;
  }
  const maxOrders = Math.max(1, ...series.map((d) => d.orders || 0));
  const barWidth = Math.min(48, Math.max(16, Math.floor(520 / Math.max(series.length, 1)) - 8));
  const gap = series.length === 1 ? 0 : 10;
  const chartInnerWidth = series.length * (barWidth + gap);
  const svgWidth = Math.max(320, chartInnerWidth + 48);
  const offsetX = Math.max(24, Math.floor((svgWidth - chartInnerWidth) / 2));
  const svgHeight = 160;

  return (
    <div className="analytics-chart-scroll">
      <svg
        role="img"
        aria-label={`Daily order trend across ${series.length} days`}
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="analytics-svg"
      >
        <title>Daily order volume trend</title>
        <line x1="16" y1="124" x2={svgWidth - 16} y2="124" className="chart-axis-line" />
        {series.map((point, idx) => {
          const h = Math.max(6, Math.round(((point.orders || 0) / maxOrders) * 96));
          const x = offsetX + idx * (barWidth + gap);
          const y = 124 - h;
          return (
            <g key={point.date}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={h}
                rx="4"
                className="chart-bar-primary"
              >
                <title>{`${point.date}: ${point.orders} order(s)`}</title>
              </rect>
              <text x={x + barWidth / 2} y={y - 5} textAnchor="middle" className="chart-label">
                {point.orders}
              </text>
              <text x={x + barWidth / 2} y={144} textAnchor="middle" className="chart-axis-label">
                {point.date.slice(5)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function BarList({ items, labelKey, valueKey, formatValue = (v) => v, tone = "primary" }) {
  if (!items?.length) return <p className="lede">No data available yet.</p>;
  const maxVal = Math.max(1, ...items.map((item) => Number(item[valueKey] || 0)));
  return (
    <ul className="analytics-bar-list">
      {items.map((item, idx) => {
        const val = Number(item[valueKey] || 0);
        const pct = Math.min(100, Math.round((val / maxVal) * 100));
        return (
          <li key={`${item[labelKey]}-${idx}`}>
            <div className="analytics-bar-meta">
              <span>{item[labelKey]}</span>
              <strong>{formatValue(val, item)}</strong>
            </div>
            <div className="analytics-bar-track" aria-hidden="true">
              <div className={`analytics-bar-fill ${tone}`} style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function AdminAnalyticsPage() {
  const { session } = useAuth();
  const [preset, setPreset] = useState("30d");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exportMsg, setExportMsg] = useState("");

  const buildRangeParams = useCallback(() => {
    if (preset === "custom" && customStart && customEnd) {
      return { range: "custom", start: customStart, end: customEnd };
    }
    return { range: preset === "custom" ? "30d" : preset };
  }, [preset, customStart, customEnd]);

  const loadAll = useCallback(async () => {
    if (!session?.token || session.user?.role !== "admin") return;
    setLoading(true);
    setError("");
    const range = buildRangeParams();
    try {
      const [overview, orders, products, customers, coupons, reviews] = await Promise.all([
        analyticsApi.overview(session.token, range),
        analyticsApi.orders(session.token, range),
        analyticsApi.products(session.token),
        analyticsApi.customers(session.token, range),
        analyticsApi.coupons(session.token),
        analyticsApi.reviews(session.token)
      ]);
      setData({ overview, orders, products, customers, coupons, reviews });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [session, buildRangeParams]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!session || session.user?.role !== "admin") {
    return (
      <main className="page empty">
        <p className="eyebrow">Admin</p>
        <h1>Admin access required.</h1>
        <Link className="button" to="/">Back home <span>→</span></Link>
      </main>
    );
  }

  async function handleExport(report) {
    setExportMsg("");
    try {
      const blob = await analyticsApi.exportCsv(session.token, report, buildRangeParams());
      triggerBlobDownload(blob, `shopwise-${report}.csv`);
      setExportMsg(`Exported ${report} CSV.`);
    } catch (err) {
      setError(err.message);
    }
  }

  const ov = data?.overview;
  const kpis = ov?.kpis || {};
  const fin = ov?.financials || {};
  const statusRows = data?.orders?.byStatus || [];
  const ratingRows = [5, 4, 3, 2, 1].map((star) => ({
    star: `${star}★`,
    count: data?.reviews?.ratingDistribution?.[star] || 0
  }));

  return (
    <div className="admin-shell">
      <AdminSidebar />
      <main className="page analytics-page">
      <p className="eyebrow">Business intelligence</p>
      <h1>Analytics.</h1>
      <div className="admin-links mobile-only-links">
        <Link className="text-button" to="/admin/catalog">Products →</Link>
        <Link className="text-button" to="/admin/orders">Orders →</Link>
        <Link className="text-button" to="/admin/coupons">Coupons →</Link>
        <Link className="text-button" to="/admin/reviews">Reviews →</Link>
        <Link className="text-button" to="/admin/notifications">Notifications →</Link>
      </div>

      <section className="analytics-toolbar" aria-label="Date range and export controls">
        <div className="analytics-presets" role="group" aria-label="Date range presets">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`preset-btn ${preset === p.key ? "active" : ""}`}
              onClick={() => setPreset(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>
        {preset === "custom" && (
          <div className="analytics-custom-dates">
            <label>
              Start
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
            </label>
            <label>
              End
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
            </label>
          </div>
        )}
        <div className="analytics-actions">
          <button type="button" className="text-button" onClick={loadAll} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
          <button type="button" className="preset-btn" onClick={() => handleExport("orders")}>
            Export Orders CSV
          </button>
          <button type="button" className="preset-btn" onClick={() => handleExport("products")}>
            Export Products CSV
          </button>
          <button type="button" className="preset-btn" onClick={() => handleExport("coupons")}>
            Export Coupons CSV
          </button>
        </div>
      </section>

      {error && <p className="form-error">{error}</p>}
      {exportMsg && <p className="success-message">{exportMsg}</p>}

      {loading && !data ? (
        <p className="lede">Loading live MongoDB analytics…</p>
      ) : data ? (
        <>
          <div className="analytics-disclaimer">
            <strong>Financial clarity:</strong> Simulated COD and mock payment order values are tracked separately and are <em>never</em> counted as genuine captured revenue. Pending refunds are awaiting manual reconciliation.
          </div>

          <section className="analytics-kpi-grid fin-grid" aria-label="Financial summary">
            <div className="kpi-card highlight">
              <span>Captured online revenue</span>
              <strong>{paiseToInr(fin.capturedOnlineRevenuePaise)}</strong>
              <small>Verified Razorpay paid only</small>
            </div>
            <div className="kpi-card">
              <span>Simulated COD value</span>
              <strong>{paiseToInr(fin.simulatedCodValuePaise)}</strong>
              <small>Demonstration orders (no real cash)</small>
            </div>
            <div className="kpi-card">
              <span>Mock payment value</span>
              <strong>{paiseToInr(fin.mockPaymentValuePaise)}</strong>
              <small>Dev/test mode only</small>
            </div>
            <div className="kpi-card">
              <span>Razorpay test mode</span>
              <strong>{paiseToInr(fin.razorpayTestValuePaise)}</strong>
              <small>Sandbox only (not revenue)</small>
            </div>
            <div className="kpi-card">
              <span>Pending online</span>
              <strong>{paiseToInr(fin.pendingOnlineValuePaise)}</strong>
              <small>Awaiting payment confirmation</small>
            </div>
            <div className="kpi-card">
              <span>Cancelled order value</span>
              <strong>{paiseToInr(fin.cancelledOrderValuePaise)}</strong>
              <small>Released back to stock</small>
            </div>
            <div className="kpi-card">
              <span>Refund pending</span>
              <strong>{paiseToInr(fin.refundPendingValuePaise)}</strong>
              <small>Manual reconciliation required</small>
            </div>
          </section>

          <section className="analytics-kpi-grid ops-grid" aria-label="Operations summary">
            <div className="kpi-card"><span>Customers</span><strong>{kpis.totalCustomers ?? 0}</strong></div>
            <div className="kpi-card"><span>Total orders</span><strong>{kpis.totalOrders ?? 0}</strong></div>
            <div className="kpi-card"><span>Pending orders</span><strong>{kpis.pendingOrders ?? 0}</strong></div>
            <div className="kpi-card"><span>Completed orders</span><strong>{kpis.completedOrders ?? 0}</strong></div>
            <div className="kpi-card"><span>Cancelled</span><strong>{kpis.cancelledOrders ?? 0}</strong><small>{kpis.cancellationRate ?? 0}% rate</small></div>
            <div className="kpi-card"><span>Products</span><strong>{kpis.totalProducts ?? 0}</strong></div>
            <div className="kpi-card"><span>Low stock alerts</span><strong>{kpis.lowStockProducts ?? 0}</strong></div>
            <div className="kpi-card"><span>Out of stock</span><strong>{kpis.outOfStockProducts ?? 0}</strong></div>
            <div className="kpi-card"><span>Avg rating</span><strong>{kpis.averageRating ?? 0}★</strong><small>{kpis.publishedReviews ?? 0} published</small></div>
            <div className="kpi-card"><span>Coupon redemptions</span><strong>{kpis.totalCouponRedemptions ?? 0}</strong><small>{paiseToInr(fin.totalDiscountPaise)} off</small></div>
          </section>

          <div className="analytics-two-col">
            <section className="analytics-card">
              <h2>Order volume trend</h2>
              <TrendChart series={data.orders?.dailyTrend} />
            </section>
            <section className="analytics-card">
              <h2>Order status distribution</h2>
              <BarList items={statusRows} labelKey="status" valueKey="count" />
            </section>
          </div>

          <div className="analytics-two-col">
            <section className="analytics-card">
              <h2>Category performance</h2>
              <BarList
                items={data.products?.byCategory}
                labelKey="category"
                valueKey="totalSold"
                formatValue={(v, row) => `${v} sold · ${row.totalStock} in stock`}
              />
            </section>
            <section className="analytics-card">
              <h2>Published rating distribution</h2>
              <BarList items={ratingRows} labelKey="star" valueKey="count" tone="accent" />
            </section>
          </div>

          <div className="analytics-two-col">
            <section className="analytics-card">
              <h2>Customer metrics</h2>
              <dl className="spec-list">
                <div><dt>New registrations (range)</dt><dd>{data.customers?.newRegistrations ?? 0}</dd></div>
                <div><dt>Customers with orders</dt><dd>{data.customers?.customersWithOrders ?? 0}</dd></div>
                <div><dt>Returning customers</dt><dd>{data.customers?.returningCustomers ?? 0}</dd></div>
                <div><dt>Repeat order rate</dt><dd>{data.customers?.repeatOrderRate ?? 0}%</dd></div>
                <div><dt>Avg order value (excl. cancelled)</dt><dd>{paiseToInr(data.customers?.averageOrderValuePaise)}</dd></div>
              </dl>
            </section>
            <section className="analytics-card">
              <div className="section-head compact">
                <h2>Low-stock alerts</h2>
                <Link className="text-button" to="/admin/catalog">Manage →</Link>
              </div>
              {data.products?.lowStockAlerts?.length ? (
                <div className="cart-list">
                  {data.products.lowStockAlerts.map((p) => (
                    <div className="cart-row compact-row" key={p._id || p.id}>
                      <span>{p.name}</span>
                      <span className="match-chip">{p.stock === 0 ? "Out of stock" : `${p.stock} left`}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="lede">All products are comfortably stocked.</p>
              )}
            </section>
          </div>

          <div className="analytics-two-col">
            <section className="analytics-card">
              <h2>Top-selling products</h2>
              {data.products?.topSelling?.length ? (
                <div className="cart-list">
                  {data.products.topSelling.map((p) => (
                    <div className="cart-row compact-row" key={p._id || p.id}>
                      <Link to={`/products/${p._id || p.id}`}>{p.name}</Link>
                      <strong>{p.soldCount} sold</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="lede">No product sales recorded yet.</p>
              )}
            </section>
            <section className="analytics-card">
              <h2>Most-viewed products</h2>
              {data.products?.mostViewed?.length ? (
                <div className="cart-list">
                  {data.products.mostViewed.map((p) => (
                    <div className="cart-row compact-row" key={p._id || p.id}>
                      <Link to={`/products/${p._id || p.id}`}>{p.name}</Link>
                      <strong>{p.viewCount} views</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="lede">No product views recorded yet.</p>
              )}
            </section>
          </div>

          <section className="analytics-card">
            <div className="section-head compact">
              <h2>Coupon performance</h2>
              <Link className="text-button" to="/admin/coupons">Manage coupons →</Link>
            </div>
            {data.coupons?.length ? (
              <div className="cart-list">
                {data.coupons.map((c) => (
                  <div className="cart-row compact-row" key={c.code}>
                    <span>
                      <strong>{c.code}</strong> · {c.discountType === "fixed" ? paiseToInr(c.value) : `${c.value}%`} off
                    </span>
                    <span>{c.usedCount} / {c.totalUsageLimit ?? "∞"} used</span>
                    <strong>{paiseToInr(c.totalDiscountPaise)} discounted</strong>
                  </div>
                ))}
              </div>
            ) : (
              <p className="lede">No coupons created yet.</p>
            )}
          </section>
        </>
      ) : null}
      </main>
    </div>
  );
}
