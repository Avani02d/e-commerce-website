import assert from "node:assert/strict";
import fs from "node:fs";
import mongoose from "../server/node_modules/mongoose/index.js";
import { api, BASE_URL, checkPage, password, register, suite } from "./lib/admin.mjs";

const ADDRESS = { name: "Asha Rao", line1: "4 Hill Road", city: "Pune", state: "MH", postalCode: "411001" };

await suite("admin operations", async ({ open, signIn, step, shot, toast, watch, expect }) => {
  const boss = await register("Operations Admin", true);
  const shopper = await register("Asha Rao");
  const quiet = await register("Quiet Visitor");
  const products = await api("GET", "/products");
  const byName = (name) => products.find((p) => p.name.startsWith(name))._id;
  const order = (name, quantity = 1) => api("POST", "/orders", { token: shopper.token, body: { items: [{ product: byName(name), quantity }], shippingAddress: ADDRESS, paymentMethod: "cod" } });
  const first = await order("Cloud Knit", 3);
  const second = await order("Minimal Desk", 2);
  const paid = await order("Compact Laptop");
  const spare = await order("Everyday Canvas");
  await api("POST", `/products/${byName("Cloud Knit")}/reviews`, { token: shopper.token, body: { rating: 5, title: "Very soft", body: "I wear them every day." } });
  await api("POST", `/products/${byName("Minimal Desk")}/reviews`, { token: shopper.token, body: { rating: 1, title: "Flickers", body: "Stopped working after a week." } });
  // A real Razorpay payment cannot be made in a test, so this one order is written as if it had been.
  await mongoose.connect(process.env.E2E_MONGO_URI);
  const db = mongoose.connection.db;
  await db.collection("orders").updateOne({ _id: new mongoose.Types.ObjectId(paid._id) }, { $set: { status: "paid", paymentStatus: "paid", paymentMethod: "razorpay", razorpayPaymentId: "pay_e2e", paidAt: new Date() } });
  await db.collection("notifications").insertOne({ type: "order_status", recipient: shopper.email, subject: "Stuck message", status: "failed", mode: "preview", attempts: 1, maxAttempts: 3, lastErrorCategory: "timeout", payload: { orderRef: "abc", status: "shipped" }, createdAt: new Date(), updatedAt: new Date() });

  const page = await open({ acceptDownloads: true });
  watch(page);
  const go = (path) => page.goto(`${BASE_URL}${path}`);
  const ref = (o) => `#${o._id.slice(-8)}`;
  const inRow = (text) => page.locator(".admin-table tbody tr", { hasText: text });
  const confirm = (name) => page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
  const view = (name) => page.locator(".admin-views button", { hasText: name }).click();
  await signIn(page, boss);

  await step("dashboard shows the real numbers and leads to the work", async () => {
    await go("/admin");
    await page.getByRole("heading", { name: "Dashboard" }).waitFor();
    const text = await page.locator(".admin-figures").first().innerText();
    assert.match(text, /Revenue\s+₹899/);
    assert.match(text, /Orders\s+4/);
    assert.match(text, /Customers\s+2/);
    assert.match(text, /Products\s+6/);
    await page.getByRole("link", { name: /2 reviews to check/ }).waitFor();
    await page.locator(".admin-sidebar").getByRole("link", { name: /Dashboard/ }).and(page.locator('[aria-current="page"]')).waitFor();
    await shot(page, "admin-dashboard");
    const chart = page.locator(".trend-plot svg");
    await chart.focus();
    await page.keyboard.press("End");
    await page.locator(".trend-tip", { hasText: "4 orders" }).waitFor();
    await page.getByLabel("What to show").selectOption("orders");
    await page.getByRole("heading", { name: "Sales: 4 orders" }).waitFor();
    await page.getByLabel("Days to show").selectOption("7");
    await page.waitForURL(/days=7/);
    await page.getByText("Show as table").click();
    // The old period stays on screen until the new one arrives.
    await page.waitForFunction(() => document.querySelectorAll(".trend-table tbody tr").length === 7, null, { timeout: 8000 });
  });

  await step("orders are found, moved on and cancelled", async () => {
    await go("/admin/orders");
    await shot(page, "admin-orders");
    await page.getByLabel("Search order, customer or product").fill(ref(first));
    await page.getByText("1 to 1 of 1 orders").waitFor();
    await page.getByLabel(`Status of order ${ref(first)}`).selectOption("shipped");
    await toast(page, `Order ${ref(first)}: shipped`);
    await inRow(ref(first)).getByRole("link", { name: /View order/ }).click();
    await page.getByRole("button", { name: "Mark as delivered" }).click();
    await toast(page, "delivered");
    assert.equal(await page.getByRole("button", { name: "Cancel order" }).count(), 0);
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
    assert.equal(fs.readFileSync(await file.path()).subarray(0, 5).toString(), "%PDF-");
    await go(`/admin/orders/${second._id}`);
    await page.getByRole("button", { name: "Cancel order" }).click();
    assert.doesNotMatch(await page.getByRole("dialog").innerText(), /email/i, "no email is promised when none is sent");
    await confirm("Cancel");
    await page.getByRole("button", { name: "Cancel order" }).click();
    await confirm("Cancel order");
    await toast(page, "cancelled");
    assert.equal((await api("GET", `/products/${byName("Minimal Desk")}`)).stock, 8, "the lamps are back in stock");
  });

  await step("a paid order that is cancelled is followed to its refund", async () => {
    await go(`/admin/orders/${paid._id}`);
    await page.getByRole("button", { name: "Cancel order" }).click();
    await confirm("Cancel order");
    await page.getByRole("button", { name: "Mark as refunded" }).click();
    await shot(page, "admin-order", false);
    await confirm("Yes, it is refunded");
    await toast(page, "Marked as refunded");
    await go("/admin/orders?payment=refunded");
    await inRow(ref(paid)).waitFor();
    await view("Cancelled");
    await page.waitForURL(/status=cancelled/);
    const today = new Date().toISOString().slice(0, 10);
    await page.getByLabel("From", { exact: true }).fill(today);
    await page.waitForURL(/from=/);
    await inRow(ref(paid)).waitFor();
    const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export orders" }).click()]);
    assert.match(fs.readFileSync(await csv.path(), "utf8"), /RevenueType/);
  });

  await step("stock is changed for one and several items, with a history", async () => {
    await go("/admin/inventory");
    await shot(page, "admin-inventory");
    await page.getByLabel("Change stock of Minimal Desk Lamp").click();
    await page.getByLabel("Pieces to add to Minimal Desk Lamp").fill("-99");
    await confirm("Update stock");
    await page.getByText("Only 8 there").waitFor();
    await page.getByLabel("Pieces to add to Minimal Desk Lamp").fill("+40");
    await page.getByLabel("Note").fill("Delivery 12");
    await confirm("Update stock");
    await toast(page, "Stock of 1 item updated");
    await inRow("Minimal Desk Lamp").getByText("48").waitFor();
    await page.getByLabel("Select Everyday Canvas Tote").check();
    await page.getByLabel("Select Ceramic Pour-Over Mug").check();
    await page.locator(".admin-bulk").getByRole("button", { name: "Change stock" }).click();
    await page.getByLabel("Change", { exact: true }).selectOption("set");
    await page.getByLabel("Reason", { exact: true }).last().selectOption("correction");
    await page.getByLabel("Same number for all").fill("0");
    await shot(page, "admin-stock-dialog", false);
    await confirm("Update stock");
    await toast(page, "Stock of 2 items updated");
    await page.getByLabel("State").selectOption("out");
    await page.getByText("1 to 2 of 2 items").waitFor();
    await page.getByLabel("History of Everyday Canvas Tote").click();
    await inRow("Correction").getByText("−23").waitFor();
    await view("History");
    await inRow("Delivery 12").getByText("+40").waitFor();
    await page.getByLabel("Reason").selectOption("cancellation");
    await inRow("Minimal Desk Lamp").getByText("+2").waitFor();
    await inRow("Minimal Desk Lamp").getByText(boss.email).first().waitFor();
    await shot(page, "admin-history");
  });

  await step("customers are found, and a role change needs the password", async () => {
    await go("/admin/customers");
    await shot(page, "admin-customers");
    await page.getByLabel("Orders", { exact: true }).selectOption("never");
    await inRow("Quiet Visitor").waitFor();
    await inRow("Asha Rao").waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.getByLabel("Search name or email").fill("asha");
    await page.getByRole("link", { name: "Asha Rao" }).click();
    await page.getByRole("heading", { name: "Asha Rao" }).waitFor();
    await inRow(ref(spare)).waitFor();
    await shot(page, "admin-customer");
    await go("/admin/customers?q=quiet");
    await page.getByRole("link", { name: "Quiet Visitor" }).click();
    await page.getByRole("button", { name: "Make administrator" }).click();
    await page.getByLabel("Your password").fill("not-the-password");
    await confirm("Make administrator");
    await page.getByText("That password is not correct").waitFor();
    await page.getByLabel("Your password").fill(password);
    await confirm("Make administrator");
    await toast(page, "Quiet Visitor is now an administrator");
    await api("GET", "/admin/todo", { token: quiet.token });
    await page.getByRole("button", { name: "Remove administrator access" }).click();
    await page.getByLabel("Your password").fill(password);
    await confirm("Remove access");
    await toast(page, "no longer an administrator");
    await assert.rejects(api("GET", "/admin/todo", { token: quiet.token }), /403/);
    await go("/admin/customers?role=admin");
    await page.getByRole("link", { name: "Operations Admin" }).click();
    await page.getByText("This is you").waitFor();
    assert.equal(await page.getByRole("button", { name: "Remove administrator access" }).count(), 0);
  });

  await step("coupons are created, edited, switched off and deleted", async () => {
    await go("/admin");
    await page.getByRole("link", { name: "Create coupon" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Code").fill("soft15");
    await dialog.getByLabel("Percent off").fill("150");
    await dialog.getByRole("button", { name: "Create coupon" }).click();
    await dialog.getByText("A percentage cannot be more than 100").waitFor();
    await dialog.getByLabel("Percent off").fill("15");
    await dialog.getByLabel("Footwear").check();
    await dialog.getByLabel("Find a product to add").fill("tote");
    await dialog.getByRole("button", { name: "Add Everyday Canvas Tote" }).click();
    await shot(page, "admin-coupon-dialog", false);
    await dialog.getByRole("button", { name: "Create coupon" }).click();
    await toast(page, "SOFT15 created");
    await page.getByLabel("Edit SOFT15").click();
    await dialog.getByRole("button", { name: "Remove Everyday Canvas Tote" }).click();
    await dialog.getByLabel("Uses in total").fill("5");
    await dialog.getByRole("button", { name: "Save coupon" }).click();
    await toast(page, "SOFT15 updated");
    const [saved] = await api("GET", "/coupons/admin", { token: boss.token });
    assert.deepEqual([saved.value, saved.totalUsageLimit, saved.applicableProducts, saved.applicableCategories], [15, 5, [], ["Footwear"]]);
    await inRow("SOFT15").getByText("0 of 5").waitFor();
    await page.getByLabel("Disable SOFT15").click();
    await toast(page, "SOFT15 disabled");
    await view("Disabled");
    await shot(page, "admin-coupons");
    await page.getByLabel("Enable SOFT15").click();
    await toast(page, "SOFT15 enabled");
    await view("All");
    await page.getByLabel("Delete SOFT15").click();
    await confirm("Delete");
    await toast(page, "SOFT15 deleted");
    await page.getByText("No coupons yet").waitFor();
  });

  await step("reviews are approved, hidden and deleted", async () => {
    await go("/admin/reviews?view=waiting");
    await inRow("Flickers").waitFor();
    await shot(page, "admin-reviews");
    await page.getByLabel("Approve: Very soft").click();
    await toast(page, "1 review approved");
    await inRow("Very soft").waitFor({ state: "detached" });
    await page.getByLabel("Select Flickers").check();
    await page.locator(".admin-bulk").getByRole("button", { name: "Hide" }).click();
    await toast(page, "1 review hidden");
    await page.getByText("No reviews match").waitFor();
    assert.equal((await api("GET", `/products/${byName("Minimal Desk")}/reviews`)).reviews.length, 0);
    await view("Hidden");
    await page.getByLabel("Delete: Flickers").click();
    await confirm("Delete");
    await toast(page, "1 review deleted");
  });

  await step("emails can be read, filtered and tried again", async () => {
    await go("/admin/notifications");
    await page.getByLabel("Kind of email").selectOption("welcome");
    await page.locator('.admin-table button:text("Read")').first().click();
    await page.getByLabel("Text of the email").waitFor();
    await shot(page, "admin-notification", false);
    await page.keyboard.press("Escape");
    await go("/admin/notifications?status=failed");
    await page.getByLabel("Try again: Stuck message").click();
    await toast(page, "Tried again: preview only");
  });

  await step("analytics follows the dates and exports", async () => {
    await go("/admin/analytics");
    await page.getByText("Razorpay test mode").waitFor();
    await shot(page, "admin-analytics");
    await page.getByRole("button", { name: "7 days" }).click();
    await page.waitForURL(/range=7d/);
    await page.waitForFunction(() => document.querySelectorAll(".trend-table tbody tr").length === 7);
    await page.getByRole("button", { name: "Other dates" }).click();
    await page.getByLabel("From", { exact: true }).fill("2026-01-01");
    await page.getByLabel("To", { exact: true }).fill("2026-01-31");
    await page.getByText("Nothing in these days yet").waitFor();
    for (const [report, pattern] of [["orders", /RevenueType/], ["products", /./], ["inventory", /Cloud Knit/], ["coupons", /./]]) {
      await page.getByLabel("Report to export").selectOption(report);
      const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export CSV" }).click()]);
      assert.match(fs.readFileSync(await file.path(), "utf8"), pattern);
      await page.getByRole("button", { name: "Export CSV" }).waitFor();
    }
  });

  await step("the activity log lists what was done", async () => {
    await go("/admin/activity");
    await shot(page, "admin-activity");
    await page.getByLabel("Area").selectOption("customer");
    await inRow("Made quiet-visitor@shopwise.local an administrator").waitFor();
    await inRow("Wrong password").waitFor();
    await page.locator(".admin-changes summary").first().click();
  });

  await step("failures are shown and can be tried again", async () => {
    expect(503);
    await page.route("**/api/admin/orders*", (route) => route.fulfill({ status: 503, contentType: "application/json", body: '{"message":"The database is away"}' }));
    await go("/admin/orders");
    await page.getByRole("alert").getByText("The database is away").waitFor();
    await page.unroute("**/api/admin/orders*");
    await page.getByRole("button", { name: "Try again" }).click();
    await inRow(ref(spare)).waitFor();
    await go("/admin/orders/64b000000000000000000000");
    await page.getByText("Order not found").waitFor();
  });

  const pages = ["", "/orders", `/orders/${spare._id}`, "/catalog", "/inventory", "/inventory?view=history", "/customers", "/coupons", "/reviews", "/notifications", "/analytics", "/activity"];
  await step("every page fits a phone, a tablet and a large screen", async () => {
    for (const [name, width, height] of [["phone", 360, 780], ["tablet", 820, 1100], ["wide", 1920, 1080]]) {
      await page.setViewportSize({ width, height });
      for (const path of pages) {
        await go(`/admin${path}`);
        await page.locator(".admin-loading").waitFor({ state: "detached" });
        await page.locator("main h1").waitFor();
        await checkPage(page).catch((e) => { throw new Error(`${name} ${path || "/"}: ${e.message}`); });
        if (name === "phone") await shot(page, `admin-phone${path.replace(/\W+/g, "-") || "-dashboard"}`, false);
      }
    }
  });

  await step("dark theme", async () => {
    await page.setViewportSize({ width: 1366, height: 860 });
    await go("/admin");
    await page.getByLabel("Toggle theme").click();
    await page.locator(".trend-plot").waitFor();
    await shot(page, "admin-dashboard-dark");
  });

  await step("shoppers and visitors are kept out", async () => {
    const shop = await open();
    watch(shop);
    for (const signedIn of [false, true]) {
      if (signedIn) await signIn(shop, shopper);
      for (const path of ["", "/customers", "/inventory", "/activity", "/catalog/new"]) {
        await shop.goto(`${BASE_URL}/admin${path}`);
        await shop.getByText("Admin access required.").waitFor();
      }
    }
  });
  await mongoose.disconnect();
});
