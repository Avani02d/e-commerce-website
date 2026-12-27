import { useState } from "react";
import { Link } from "react-router-dom";
import { IconStar } from "../common/Icons.jsx";
import { useAdminData, useFilters } from "./adminHooks.js";
import { asDate, asDateTime, count, orderRef, paise, plural, rupees } from "./format.js";
import TrendChart, { shortMoney } from "./TrendChart.jsx";
import { Failed, Loading, PageHead, Select, Status, Thumb } from "./ui.jsx";

const METRICS = [["valuePaise", "Order value"], ["orders", "Orders"], ["revenuePaise", "Money received"]];
const RANGES = [["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"]];
const TOTAL_OF = { valuePaise: "orderValuePaise", orders: "orders", revenuePaise: "revenuePaise" };

function compare(now, before, days) {
  if (!before) return now ? `None in the ${days} days before` : "";
  const change = Math.round(((now - before) / before) * 100);
  return change === 0 ? `Same as the ${days} days before` : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than the ${days} days before`;
}

export default function AdminDashboardPage() {
  const { values, set } = useFilters({ days: "30" });
  const [metric, setMetric] = useState("valuePaise");
  const { data, error, loading, reload } = useAdminData("/admin/dashboard", { days: values.days });
  const head = (
    <PageHead title="Dashboard">
      <Link className="button-secondary" to="/admin/coupons?new=1">Create coupon</Link>
      <Link className="button-secondary" to="/admin/inventory">Update stock</Link>
      <Link className="button" to="/admin/catalog/new">Add product</Link>
    </PageHead>
  );
  if (!data) return <>{head}{error ? <Failed message={error} onRetry={reload} /> : <Loading label="Loading dashboard" />}</>;

  const { totals, period, previous, trend, stock, lowStock, recentOrders, reviews, todo } = data;
  const money = metric !== "orders";
  const format = money ? paise : (n) => plural(n, "order");
  const total = TOTAL_OF[metric];
  const tasks = [
    [todo.orders, "/admin/orders", plural(todo.orders, "order"), "to handle"],
    [todo.refunds, "/admin/orders?payment=refund_pending", plural(todo.refunds, "refund"), "to make"],
    [todo.reviews, "/admin/reviews?view=waiting", plural(todo.reviews, "review"), "to check"],
    [stock.out, "/admin/inventory?state=out", plural(stock.out, "item"), "out of stock"],
    [stock.low, "/admin/inventory?state=low", plural(stock.low, "item"), "low on stock"]
  ].filter(([n]) => n > 0);

  return (
    <>
      {head}
      {error && <p className="form-error" role="alert">{error} <button type="button" className="text-button" onClick={reload}>Try again</button></p>}
      {tasks.length > 0 && (
        <nav className="admin-todo" aria-label="Waiting for you">
          {tasks.map(([, to, what, rest]) => <Link key={to} to={to}><strong>{what}</strong> {rest}</Link>)}
        </nav>
      )}
      <dl className="admin-figures" aria-label="Totals since the shop opened">
        <div><dt>Revenue</dt><dd>{paise(totals.revenuePaise)}<small>Paid online. All orders are worth {paise(totals.orderValuePaise)}, including cash on delivery and test payments</small></dd></div>
        <div><dt>Orders</dt><dd>{count(totals.orders)}<small>Without cancelled ones</small></dd></div>
        <div><dt>Customers</dt><dd>{count(totals.customers)}<small>{count(period.newCustomers)} new in {data.days} days</small></dd></div>
        <div><dt>Products</dt><dd>{count(totals.products)}<small>{plural(stock.units, "piece")} in stock, worth {rupees(stock.value)}</small></dd></div>
      </dl>

      <div className="admin-grid">
        <section className="admin-panel is-full" aria-labelledby="sales">
          <div className="admin-panel-head">
            <div>
              <h2 id="sales">Sales: {format(period[total])}</h2>
              <p>{compare(period[total], previous[total], data.days)}</p>
            </div>
            <div className="admin-filters" style={{ margin: 0 }}>
              <Select label="What to show" value={metric} onChange={setMetric} options={METRICS} />
              <Select label="Days to show" value={values.days} onChange={(days) => set({ days })} options={RANGES} />
            </div>
          </div>
          <div aria-busy={loading || undefined}>
            <TrendChart points={trend} metric={metric} label={`${METRICS.find(([k]) => k === metric)[1]} per day`} whole={!money}
              format={format} axisFormat={money ? shortMoney : count} detail={(p) => (money ? plural(p.orders, "order") : paise(p.valuePaise))} />
          </div>
        </section>

        <section className="admin-panel is-two-thirds" aria-labelledby="recent">
          <div className="admin-panel-head"><h2 id="recent">Recent orders</h2><Link className="text-button" to="/admin/orders">All orders</Link></div>
          {recentOrders.length ? (
            <ul className="admin-list">
              {recentOrders.map((o) => (
                <li key={o._id}>
                  <div><Link to={`/admin/orders/${o._id}`}>{orderRef(o._id)}</Link><small>{o.user?.name || "Deleted account"}, {asDateTime(o.createdAt)}</small></div>
                  <Status value={o.status} />
                  <strong className="is-end">{rupees(o.total)}</strong>
                </li>
              ))}
            </ul>
          ) : <p>No orders yet. They appear here as soon as a customer checks out.</p>}
        </section>

        <section className="admin-panel is-third" aria-labelledby="low">
          <div className="admin-panel-head"><h2 id="low">Low on stock</h2><Link className="text-button" to="/admin/inventory">Inventory</Link></div>
          {lowStock.length ? (
            <ul className="admin-list">
              {lowStock.map((r) => (
                <li key={`${r.productId}:${r.variantId}`}>
                  <Thumb product={r} />
                  <div><Link to={`/admin/catalog/${r.productId}`}>{r.name}</Link>{r.variantName && <small>{r.variantName}</small>}</div>
                  <Status value={r.state}>{r.stock < 1 ? "Out of stock" : `${count(r.stock)} left`}</Status>
                </li>
              ))}
            </ul>
          ) : <p>Everything is well stocked.</p>}
        </section>

        <section className="admin-panel is-full" aria-labelledby="reviews">
          <div className="admin-panel-head"><h2 id="reviews">Reviews to check</h2><Link className="text-button" to="/admin/reviews?view=waiting">{reviews.waiting ? `All ${count(reviews.waiting)}` : "All reviews"}</Link></div>
          {reviews.items.length ? (
            <ul className="admin-list">
              {reviews.items.map((r) => (
                <li key={r._id}>
                  <span className="admin-stars" aria-label={`${r.rating} out of 5 stars`}><IconStar size={14} filled /> {r.rating}</span>
                  <div><strong>{r.title}</strong><small>{r.product?.name || "Deleted product"}, by {r.user?.name || "a deleted account"}, {asDate(r.createdAt)}</small></div>
                  {r.status === "flagged" && <Status value="flagged" />}
                </li>
              ))}
            </ul>
          ) : <p>No reviews are waiting.</p>}
        </section>
      </div>
    </>
  );
}
