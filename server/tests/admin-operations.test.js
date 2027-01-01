import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import jwt from "jsonwebtoken";
import AuditLog from "../models/AuditLog.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Review from "../models/Review.js";
import StockMovement from "../models/StockMovement.js";
import User from "../models/User.js";
import { ADDRESS, PASSWORD, startAdminApp, startServer } from "./lib/adminHarness.js";
import { adminRouteList } from "./lib/adminRoutes.js";

describe("Admin operations and access control", () => {
  let app, admin, second, user, product;
  const as = (who) => (method, path, body) => app.call(method, path, { token: who.token, body });
  let call, shop;
  const newOrder = (extra = {}) => Order.create({
    user: user.id, items: [{ name: "Mug", product: String(product._id), quantity: 1, price: 100 }], total: 100, paymentAmount: 10000, shippingAddress: ADDRESS, ...extra
  });

  before(async () => {
    app = await startAdminApp("admin_ops");
    admin = await app.person("admin", "boss");
    second = await app.person("admin", "deputy");
    user = await app.person("user", "shopper");
    call = as(admin);
    shop = as(user);
    product = await Product.create({ name: "Mug", category: "Home", price: 100, stock: 50 });
  });
  after(() => app?.stop());

  it("closes every admin route to visitors and shoppers", async () => {
    const id = String(product._id);
    const routes = [
      ...["dashboard", "todo", "activity", "products", "products/options", `products/${id}`, "inventory", "inventory/movements", "customers", `customers/${user.id}`,
        `customers/${user.id}/orders`, "orders", "reviews", "analytics/overview", "analytics/export", "notifications"].map((p) => ["GET", `/admin/${p}`]),
      ["POST", "/admin/products/bulk"], ["POST", `/admin/products/${id}/duplicate`], ["PATCH", `/admin/products/${id}/status`], ["PUT", `/admin/products/${id}/images`],
      ["POST", "/admin/inventory/adjust"], ["PATCH", `/admin/customers/${user.id}/role`], ["POST", `/admin/orders/${id}/refunded`], ["POST", "/admin/reviews/bulk"],
      ["POST", "/products"], ["PUT", `/products/${id}`], ["DELETE", `/products/${id}`], ["GET", "/orders/admin"], ["PATCH", `/orders/admin/${id}/status`],
      ["GET", "/coupons/admin"], ["POST", "/coupons/admin"], ["DELETE", `/coupons/admin/${id}`], ["GET", "/reviews/admin"], ["PATCH", `/reviews/admin/${id}/status`],
      ["GET", "/uploads/status"], ["DELETE", `/uploads/products/${id}/images/${id}`]
    ];
    await Promise.all(routes.map(async ([method, path]) => {
      const body = method === "GET" ? undefined : {};
      assert.equal((await app.call(method, path, { body })).status, 401, `${method} ${path} without a session`);
      assert.equal((await app.call(method, path, { body, token: user.token })).status, 403, `${method} ${path} as a shopper`);
    }));
    assert.ok(await Product.exists({ _id: id }));
  });

  it("limits admin requests everywhere, separately from the shop", async () => {
    const small = await startServer({ api: 3, coupons: 3, admin: 6 });
    const status = async (path) => (await fetch(`${small.root}${path}`, { headers: { Authorization: `Bearer ${admin.token}` } })).status;
    const seen = [];
    for (const path of ["/coupons/admin", "/admin/todo", "/orders/admin", "/COUPONS/admin", "/coupons/admin?x=1", "/Admin/todo"]) seen.push(await status(path));
    assert.deepEqual(seen, [200, 200, 200, 200, 200, 200], "more than the shop's limit of three");
    assert.equal(await status("/coupons/admin"), 429);
    assert.equal(await status("/admin/todo"), 429);
    assert.equal(await status("/products"), 200, "the shop is not affected");
    await small.close();
  });

  it("follows the role in the database, not the one in the token", async () => {
    await User.updateOne({ _id: second.id }, { role: "user" });
    const review = await Review.create({ user: user.id, product: product._id, rating: 4, title: "Nice", body: "Good mug" });
    assert.equal((await as(second)("DELETE", `/reviews/${review._id}`)).status, 404, "a former administrator cannot delete other people's reviews");
    const theirs = await newOrder();
    assert.equal((await as(second)("GET", `/orders/${theirs._id}/pdf`)).status, 404);
    await User.updateOne({ _id: second.id }, { role: "admin" });
    assert.equal((await as(second)("GET", `/orders/${theirs._id}/pdf`)).status, 200);
    await User.updateOne({ _id: user.id }, { role: "admin" });
    assert.equal((await shop("GET", "/admin/todo")).status, 200, "a promotion applies without signing in again");
    await User.updateOne({ _id: user.id }, { role: "user" });
  });

  it("guards role changes", async () => {
    const change = (id, body, who = call) => who("PATCH", `/admin/customers/${id}/role`, body);
    assert.equal((await change(user.id, { role: "admin" })).status, 400, "password required");
    assert.equal((await change(user.id, { role: "admin", password: "wrong" })).status, 403);
    assert.equal((await change(user.id, { role: "owner", password: PASSWORD })).status, 400);
    assert.equal((await change(admin.id, { role: "user", password: PASSWORD })).status, 409, "not your own role");
    assert.equal((await User.findById(user.id)).role, "user");
    assert.equal(await AuditLog.countDocuments({ action: "customer.role_denied" }), 1);

    const google = await app.person("admin", "googler", { password: undefined, authProvider: "google", googleSub: "g-1" });
    assert.equal((await change(user.id, { role: "admin", password: "anything" }, as(google))).status, 403);
    assert.equal((await change(google.id, { role: "user", password: PASSWORD })).status, 200);

    const made = await change(user.id, { role: "admin", password: PASSWORD });
    assert.equal(made.data.role, "admin");
    assert.equal(made.data.password, undefined);
    assert.equal((await change(user.id, { role: "user", password: PASSWORD })).status, 200);
    const [log] = await AuditLog.find({ action: "customer.role" }).sort({ _id: -1 }).lean();
    assert.deepEqual([log.actorEmail, log.entityId, log.changes.role], [admin.email, user.id, { from: "admin", to: "user" }]);
  });

  it("always keeps an administrator, even when two remove each other at once", async () => {
    for (let round = 0; round < 5; round += 1) {
      await Promise.all([
        call("PATCH", `/admin/customers/${second.id}/role`, { role: "user", password: PASSWORD }),
        as(second)("PATCH", `/admin/customers/${admin.id}/role`, { role: "user", password: PASSWORD })
      ]);
      assert.ok((await User.countDocuments({ role: "admin" })) >= 1);
      await User.updateMany({ _id: { $in: [admin.id, second.id] } }, { role: "admin" });
    }
  });

  it("lists customers with order totals and never exposes secrets", async () => {
    await newOrder({ status: "cancelled" });
    const { data } = await call("GET", "/admin/customers?q=shopper&sort=highest-value");
    assert.deepEqual([data.items.length, data.items[0].orderCount, data.items[0].valuePaise], [1, 2, 10000]);
    const profile = (await call("GET", `/admin/customers/${user.id}`)).data;
    assert.equal(profile.lastAddress.city, "Pune");
    for (const text of [JSON.stringify(data), JSON.stringify(profile)]) assert.doesNotMatch(text, /password|googleSub|\$2[aby]\$/i);
    assert.equal((await call("GET", `/admin/customers/${user.id}/orders?limit=1`)).data.pagination.totalPages, 2);
    assert.equal((await call("GET", "/admin/customers?activity=never&role=user")).data.items.some((c) => c._id === user.id), false);
    assert.equal((await call("GET", "/admin/customers/64b000000000000000000000")).status, 404);
  });

  it("only allows order steps that make sense", async () => {
    const step = (order, status) => call("PATCH", `/orders/admin/${order._id}/status`, { status });
    const cod = await newOrder();
    assert.equal((await step(cod, "shipped")).status, 200);
    assert.equal((await step(cod, "pending")).status, 409);
    const delivered = await step(cod, "delivered");
    assert.deepEqual(delivered.data.nextStatuses, []);
    const before = (await Product.findById(product._id)).stock;
    assert.equal((await step(cod, "cancelled")).status, 409, "a delivered order is finished");
    assert.equal((await Product.findById(product._id)).stock, before);

    const mine = await newOrder();
    await step(mine, "cancelled");
    const moved = await StockMovement.findOne({ order: mine._id }).lean();
    assert.deepEqual([moved.type, moved.delta, moved.actorEmail], ["cancellation", 1, admin.email]);

    const unpaid = await newOrder({ paymentMethod: "online", paymentStatus: "pending" });
    assert.equal((await step(unpaid, "shipped")).status, 409, "nobody has paid");
    assert.equal((await step(unpaid, "cancelled")).status, 200);

    const paid = await newOrder({ paymentMethod: "razorpay", paymentStatus: "paid", status: "paid" });
    const stock = (await Product.findById(product._id)).stock;
    const [cancel, ship, again] = (await Promise.all([step(paid, "cancelled"), step(paid, "shipped"), step(paid, "cancelled")])).map((r) => r.status === 200);
    // Shipping may finish before a cancellation is read; cancelling a shipped order is allowed.
    assert.ok(!(cancel && again), "cancelled once at most");
    const cancelled = cancel || again;
    assert.ok(cancelled || ship, "one change wins");
    assert.equal((await Order.findById(paid._id)).status, cancelled ? "cancelled" : "shipped");
    assert.equal((await Product.findById(product._id)).stock, stock + (cancelled ? 1 : 0), "stock comes back once");
    await Order.updateOne({ _id: paid._id }, { status: "cancelled", paymentStatus: "refund_pending" });
    assert.equal((await call("POST", `/admin/orders/${paid._id}/refunded`)).data.paymentStatus, "refunded");
    assert.equal((await call("POST", `/admin/orders/${paid._id}/refunded`)).status, 409);
  });

  it("finds orders by customer, reference, status and date", async () => {
    const order = await newOrder({ createdAt: new Date("2026-01-15T10:00:00Z") });
    const ids = async (qs) => (await call("GET", `/admin/orders?${qs}`)).data.items.map((o) => o._id);
    const id = String(order._id);
    assert.ok((await ids("q=shopper@example")).includes(id));
    assert.deepEqual(await ids(`q=%23${id.slice(-8)}`), [id]);
    assert.deepEqual(await ids("from=2026-01-15&to=2026-01-15"), [id]);
    assert.ok(!(await ids("status=delivered")).includes(id));
    assert.equal((await call("GET", "/admin/orders?from=2026-13-45")).status, 400);
  });

  it("queues reviews until someone has looked at them", async () => {
    await Review.deleteMany({});
    const created = await shop("POST", `/products/${product._id}/reviews`, { rating: 2, title: "Chipped", body: "Arrived chipped" });
    const id = created.data.review.id;
    const waiting = async () => (await call("GET", "/admin/reviews?view=waiting")).data.counts.waiting;
    assert.equal(await waiting(), 1);
    assert.equal((await app.call("GET", `/products/${product._id}/reviews`)).data.reviews.length, 1, "still published at once");
    await call("PATCH", `/reviews/admin/${id}/status`, { status: "published" });
    assert.equal(await waiting(), 0);
    await shop("PUT", `/reviews/${id}`, { rating: 1, title: "Chipped!", body: "Edited text here" });
    assert.equal(await waiting(), 1, "edited reviews come back");
    assert.equal((await call("POST", "/admin/reviews/bulk", { ids: [id], action: "hidden" })).data.count, 1);
    assert.equal((await Product.findById(product._id)).ratingCount, 0);
    assert.equal((await call("GET", "/admin/reviews?q=chipped&rating=1&view=hidden")).data.items.length, 1);
    await call("POST", "/admin/reviews/bulk", { ids: [id], action: "delete" });
    assert.equal(await Review.countDocuments(), 0);
  });

  it("checks coupons against what they already are", async () => {
    const expiresAt = new Date(Date.now() + 1e9).toISOString();
    const { data: coupon } = await call("POST", "/coupons/admin", { code: "SAVE20", discountType: "percentage", value: 20, expiresAt });
    const edit = (body) => call("PUT", `/coupons/admin/${coupon._id}`, body);
    assert.equal((await edit({ value: 150 })).status, 400, "still a percentage");
    assert.equal((await edit({ startsAt: "2090-01-01" })).status, 400);
    assert.equal((await edit({ discountType: "fixed", value: 50000 })).status, 200);
    assert.equal((await edit({ discountType: "percentage" })).status, 400, "500 rupees is not a percentage");
    const used = await shop("POST", "/orders", { items: [{ product: String(product._id), quantity: 6 }], shippingAddress: ADDRESS, couponCode: "SAVE20" });
    assert.equal(used.status, 201);
    assert.equal((await call("DELETE", `/coupons/admin/${coupon._id}`)).status, 409);
    const { data: unused } = await call("POST", "/coupons/admin", { code: "NEVER", discountType: "fixed", value: 100, expiresAt });
    assert.equal((await call("DELETE", `/coupons/admin/${unused._id}`)).status, 200);
  });

  it("says that customers get emails only when they really do", async () => {
    const before = process.env.EMAIL_MODE;
    const sent = async (mode) => {
      process.env.EMAIL_MODE = mode;
      return (await call("GET", "/admin/todo")).data.emailsSent;
    };
    try {
      assert.deepEqual([await sent("live"), await sent("preview"), await sent("disabled"), await sent("nonsense")], [true, false, false, false]);
    } finally {
      process.env.EMAIL_MODE = before;
    }
  });

  it("reports real totals on the dashboard", async () => {
    await Order.deleteMany({});
    await newOrder();
    await newOrder({ status: "cancelled" });
    await newOrder({ paymentMethod: "razorpay", paymentStatus: "paid", status: "paid", total: 250, paymentAmount: 25000 });
    await newOrder({ createdAt: new Date(Date.now() - 40 * 86400_000) });
    const { data } = await call("GET", "/admin/dashboard?days=30");
    assert.deepEqual([data.totals.revenuePaise, data.totals.orderValuePaise, data.totals.orders], [25000, 45000, 3]);
    assert.deepEqual([data.period.orders, data.previous.orders, data.trend.length], [2, 1, 30]);
    const today = data.trend.at(-1);
    assert.deepEqual([today.date, today.orders, today.valuePaise], [new Date().toISOString().slice(0, 10), 2, 35000]);
    assert.equal(data.totals.customers, await User.countDocuments({ role: "user" }));
    assert.equal(data.todo.orders, 3);
    const longRange = await call("GET", "/admin/analytics/orders?range=90d");
    assert.equal(longRange.data.dailyTrend.at(-1).date, today.date);
  });

  it("keeps an activity log that shoppers' input cannot distort, and exports stock", async () => {
    const { data } = await call("GET", "/admin/activity?type=customer");
    assert.ok(data.items.length > 0 && data.items.every((e) => e.entityType === "customer"));
    await Product.create({ name: "=HYPERLINK(1)", category: "Home", price: 1, variants: [{ name: "Red", price: 1, stock: 2 }], stock: 2 });
    const csv = (await call("GET", "/admin/analytics/export?report=inventory")).data;
    assert.match(csv, /'=HYPERLINK\(1\),Red/);
    assert.equal(await AuditLog.countDocuments({ action: "report.export" }), 1);
  });

  it("closes every administrator route in the code, whatever its method", async () => {
    const routes = adminRouteList();
    assert.ok(routes.length >= 50, `${routes.length} routes`);
    const former = await app.person("user", "former");
    const claim = jwt.sign({ id: former.id, email: former.email, role: "admin" }, process.env.JWT_SECRET, { algorithm: "HS256" });
    await Promise.all(routes.map(async ([method, path]) => {
      const status = async (token) => (await app.call(method, path, { token, body: method === "GET" ? undefined : {} })).status;
      assert.equal(await status(), 401, `${method} ${path} without a session`);
      assert.equal(await status("not-a-token"), 401, `${method} ${path} with an invalid session`);
      assert.equal(await status(user.token), 403, `${method} ${path} as a shopper`);
      assert.equal(await status(claim), 403, `${method} ${path} with an old administrator session`);
      const mine = await status(admin.token);
      assert.ok(mine !== 401 && mine !== 403, `${method} ${path} as administrator: ${mine}`);
    }));
    assert.ok(await Product.exists({ _id: product._id }));
  });
});
