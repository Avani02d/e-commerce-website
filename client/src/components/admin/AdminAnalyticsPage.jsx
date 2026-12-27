import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useToast } from "../../context/ToastContext.jsx";
import { useAdminApi, useAdminData, useFilters } from "./adminHooks.js";
import { asDay, count, label, paise, plural } from "./format.js";
import TrendChart, { shortMoney } from "./TrendChart.jsx";
import { Failed, Loading, PageHead, Select, Status } from "./ui.jsx";

const RANGES = [["today", "Today"], ["7d", "7 days"], ["30d", "30 days"], ["90d", "90 days"], ["custom", "Other dates"]];
const REPORTS = [["orders", "Orders of these days"], ["products", "Products"], ["inventory", "Stock"], ["coupons", "Coupons"]];
const DAY = 86400_000;

function Bars({ rows, empty }) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  if (!max) return <p>{empty}</p>;
  return (
    <ul className="admin-bars">
      {rows.map((r) => (
        <li key={r.name}>
          <div>{r.name}<span>{r.text}</span></div>
          <div className="admin-bar" aria-hidden="true">{r.value > 0 && <i style={{ width: `${(r.value / max) * 100}%` }} />}</div>
        </li>
      ))}
    </ul>
  );
}
function Panel({ title, link, className, children }) {
  const id = title.toLowerCase().replace(/\W+/g, "-");
  return (
    <section className={`admin-panel ${className || ""}`} aria-labelledby={id}>
      <div className="admin-panel-head"><h2 id={id}>{title}</h2>{link && <Link className="text-button" to={link[0]}>{link[1]}</Link>}</div>
      {children}
    </section>
  );
}
function Facts({ rows }) {
  return <dl className="admin-facts">{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;
}

/** The server only answers with days that had orders; the chart shows every day of the range. */
function everyDay(trend, { start, end }) {
  const byDay = new Map(trend.map((d) => [d.date, d]));
  const first = Math.floor(new Date(start).getTime() / DAY);
  const last = Math.floor(new Date(end).getTime() / DAY);
  return Array.from({ length: last - first + 1 }, (_, i) => {
    const date = new Date((first + i) * DAY).toISOString().slice(0, 10);
    const d = byDay.get(date);
    return { date, orders: d ? d.orders - d.cancelled : 0, valuePaise: d?.valuePaise || 0 };
  });
}

export default function AdminAnalyticsPage() {
  const api = useAdminApi();
  const toast = useToast();
  const { values, set } = useFilters({ range: "30d", start: "", end: "" });
  const [metric, setMetric] = useState("orders");
  const [report, setReport] = useState("orders");
  const [busy, setBusy] = useState(false);
  const custom = values.range === "custom";
  const complete = custom && values.start && values.end;
  const range = complete ? { range: "custom", start: values.start, end: values.end } : { range: custom ? "30d" : values.range };

  const overview = useAdminData("/admin/analytics/overview", range);
  const orders = useAdminData("/admin/analytics/orders", range);
  const customers = useAdminData("/admin/analytics/customers", range);
  const products = useAdminData("/admin/analytics/products");
  const coupons = useAdminData("/admin/analytics/coupons");
  const reviews = useAdminData("/admin/analytics/reviews");
  const parts = [overview, orders, customers, products, coupons, reviews];
  const error = parts.find((p) => p.error)?.error;
  const reload = () => parts.forEach((p) => p.reload());
  const trend = useMemo(() => (orders.data && overview.data ? everyDay(orders.data.dailyTrend, overview.data.dateRange) : []), [orders.data, overview.data]);

  async function download() {
    setBusy(true);
    try {
      await api.download("/admin/analytics/export", { report, ...range }, `shopwise-${report}.csv`);
      toast.success(`Exported ${report} CSV`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  const head = (
    <>
      <PageHead title="Analytics">
        <Select label="Report to export" value={report} onChange={setReport} options={REPORTS} />
        <button type="button" className="button-secondary" onClick={download} disabled={busy}>{busy ? "Exporting…" : "Export CSV"}</button>
      </PageHead>
      <div className="admin-filters" role="group" aria-label="Days to show">
        {RANGES.map(([key, name]) => <button key={key} type="button" className={`preset-btn ${values.range === key ? "active" : ""}`} aria-pressed={values.range === key} onClick={() => set(key === "custom" ? { range: key } : { range: key, start: "", end: "" })}>{name}</button>)}
        {custom && <>
          <div className="admin-dates"><label className="admin-date">From <input type="date" value={values.start} max={values.end || undefined} onChange={(e) => set({ start: e.target.value })} /></label>
          <label className="admin-date">To <input type="date" value={values.end} min={values.start || undefined} onChange={(e) => set({ end: e.target.value })} /></label></div>
          {!complete && <span className="admin-hint">Choose both days. Showing the last 30 until then.</span>}
        </>}
      </div>
    </>
  );
  if (parts.some((p) => !p.data)) return <>{head}{error ? <Failed message={error} onRetry={reload} /> : <Loading label="Loading analytics" />}</>;

  const { kpis, financials: fin, dateRange } = overview.data;
  const money = metric === "valuePaise";
  const c = customers.data;
  return (
    <>
      {head}
      {error && <p className="form-error" role="alert">{error} <button type="button" className="text-button" onClick={reload}>Try again</button></p>}
      <dl className="admin-figures">
        <div><dt>Captured online revenue</dt><dd>{paise(fin.capturedOnlineRevenuePaise)}<small>Real payments confirmed by Razorpay</small></dd></div>
        <div><dt>Order value</dt><dd>{paise(fin.orderValuePaise)}<small>All orders that were not cancelled</small></dd></div>
        <div><dt>Orders</dt><dd>{count(kpis.totalOrders)}<small>{count(kpis.cancelledOrders)} cancelled, {kpis.cancellationRate}%</small></dd></div>
        <div><dt>Discounts given</dt><dd>{paise(fin.totalDiscountPaise)}<small>{plural(kpis.totalCouponRedemptions, "coupon use")}</small></dd></div>
      </dl>
      <div className="admin-grid" aria-busy={parts.some((p) => p.loading) || undefined}>
        <section className="admin-panel is-full" aria-labelledby="per-day">
          <div className="admin-panel-head">
            <div><h2 id="per-day">{money ? "Order value" : "Orders"} per day</h2><p>{asDay(dateRange.start.slice(0, 10))} to {asDay(dateRange.end.slice(0, 10))}, without cancelled orders</p></div>
            <Select label="What to show" value={metric} onChange={setMetric} options={[["orders", "Orders"], ["valuePaise", "Order value"]]} />
          </div>
          <TrendChart points={trend} metric={metric} whole={!money} label={money ? "Order value per day" : "Orders per day"} format={money ? paise : (n) => plural(n, "order")} axisFormat={money ? shortMoney : count}
            detail={(p) => (money ? plural(p.orders, "order") : paise(p.valuePaise))} />
        </section>
        <Panel title="Where the order value comes from">
          <Facts rows={[
            ["Razorpay, paid", paise(fin.capturedOnlineRevenuePaise)], ["Cash on delivery", paise(fin.simulatedCodValuePaise)], ["Razorpay test mode", paise(fin.razorpayTestValuePaise)], ["Mock payments", paise(fin.mockPaymentValuePaise)],
            ["Waiting for online payment", paise(fin.pendingOnlineValuePaise)], ["Cancelled", paise(fin.cancelledOrderValuePaise)], ["Refund pending", paise(fin.refundPendingValuePaise)]
          ]} />
          <p className="admin-hint" style={{ marginTop: "0.9rem" }}>Test and mock payments move no money, so they never count as revenue.</p>
        </Panel>
        <Panel title="Orders by status" link={["/admin/orders", "Orders"]}>
          <Bars empty="No orders in these days." rows={orders.data.byStatus.map((s) => ({ name: label(s.status), value: s.count, text: `${count(s.count)}, ${paise(s.valuePaise)}` }))} />
        </Panel>
        <Panel title="Customers" link={["/admin/customers", "Customers"]}>
          <Facts rows={[["New in these days", count(c.newRegistrations)], ["Registered", count(kpis.totalCustomers)], ["Have ordered", count(c.customersWithOrders)], ["Have ordered again", `${count(c.returningCustomers)} (${c.repeatOrderRate}%)`], ["Average order", paise(c.averageOrderValuePaise)]]} />
        </Panel>
        <Panel title="Ratings" link={["/admin/reviews", "Reviews"]}>
          <Bars empty="No published reviews yet." rows={[5, 4, 3, 2, 1].map((n) => ({ name: n === 1 ? "1 star" : `${n} stars`, value: reviews.data.ratingDistribution[n], text: count(reviews.data.ratingDistribution[n]) }))} />
        </Panel>
        <Panel title="Sold by category">
          <Bars empty="Nothing sold yet." rows={products.data.byCategory.map((r) => ({ name: r.category, value: r.totalSold, text: `${count(r.totalSold)} sold, ${count(r.totalStock)} in stock` }))} />
        </Panel>
        <Panel title="Low on stock" link={["/admin/inventory?state=low", "Inventory"]}>
          {products.data.lowStockAlerts.length ? <ul className="admin-list">{products.data.lowStockAlerts.slice(0, 8).map((r) => <li key={`${r.productId}:${r.variantId}`}><div><Link to={`/admin/catalog/${r.productId}`}>{r.name}</Link>{r.variantName && <small>{r.variantName}</small>}</div><Status value={r.state}>{r.stock < 1 ? "Out of stock" : `${count(r.stock)} left`}</Status></li>)}</ul> : <p>Everything is well stocked.</p>}
        </Panel>
        {[["Best sellers", "topSelling", "soldCount", "sold", "Nothing sold yet."], ["Most viewed", "mostViewed", "viewCount", "views", "No product has been viewed yet."]].map(([title, key, field, unit, empty]) => {
          const rows = products.data[key].filter((p) => p[field] > 0);
          return <Panel key={key} title={title}>{rows.length ? <ul className="admin-list">{rows.map((p) => <li key={p._id}><div><Link to={`/admin/catalog/${p._id}`}>{p.name}</Link></div><span className="is-end">{count(p[field])} {unit}</span></li>)}</ul> : <p>{empty}</p>}</Panel>;
        })}
        <Panel title="Coupons" link={["/admin/coupons", "Coupons"]} className="is-full">
          {coupons.data.length ? <ul className="admin-list">{coupons.data.map((k) => <li key={k.id}><div><strong>{k.code}</strong><small>{k.discountType === "fixed" ? paise(k.value) : `${k.value}%`} off</small></div><span>Used {count(k.usedCount)}{k.totalUsageLimit ? ` of ${count(k.totalUsageLimit)}` : ""}</span><span className="is-end">{paise(k.totalDiscountPaise)} given</span></li>)}</ul> : <p>No coupons yet.</p>}
        </Panel>
      </div>
    </>
  );
}
