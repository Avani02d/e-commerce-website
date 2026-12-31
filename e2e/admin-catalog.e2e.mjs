import assert from "node:assert/strict";
import { api, BASE_URL, checkPage, register, suite } from "./lib/admin.mjs";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const image = (name) => ({ name, mimeType: "image/png", buffer: PNG });

await suite("admin catalog", async ({ open, signIn, step, shot, toast, watch }) => {
  const boss = await register("Catalog Admin", true);
  const shopper = await register("Option Shopper");
  const page = await open();
  watch(page);
  await signIn(page, boss);
  const go = (path) => page.goto(`${BASE_URL}${path}`);
  const row = (name) => page.locator(".admin-table tbody tr", { has: page.getByRole("link", { name, exact: true }) });
  const confirm = (name) => page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
  let id;

  await step("shows field errors and focuses the first one", async () => {
    await go("/admin/catalog/new");
    await page.getByRole("button", { name: "Create product" }).click();
    await page.getByText("Enter a name").waitFor();
    await page.waitForFunction(() => document.activeElement?.name === "name");
    await page.getByText("Enter a category").waitFor();
  });

  await step("creates a product with images, options, comparison values and details", async () => {
    await page.getByLabel("Name", { exact: true }).fill("Ridge Runner");
    await page.getByLabel("Category", { exact: true }).fill("Footwear");
    await page.getByLabel("Brand (optional)").fill("Northpeak");
    await page.getByLabel("Short description").fill("A light trail shoe");
    await page.getByLabel("Upload product images").setInputFiles([image("front.png"), image("back.png")]);
    await page.getByLabel("Description of image 1").fill("Front view");
    await page.getByLabel("Move image 2 earlier").click();
    for (const [i, [colour, size, price, stock]] of [["Olive", "8", "3200", "4"], ["Black", "9", "2900", "20"]].entries()) {
      await page.getByRole("button", { name: "Add option" }).click();
      await page.getByLabel(`Option ${i + 1} Colour`).fill(colour);
      await page.getByLabel(`Option ${i + 1} Size`).fill(size);
      await page.getByLabel(`Option ${i + 1} Price (₹)`).fill(price);
      await page.getByLabel(`Option ${i + 1} Stock`).fill(stock);
    }
    await page.getByLabel("Product family").selectOption("sneakers");
    await page.getByLabel(/^Weight/).first().fill("310");
    await page.getByLabel("Features").fill("Lug sole\nReflective heel");
    await page.getByLabel("Tags").fill("trail, hiking");
    await page.getByRole("button", { name: "Add specification" }).click();
    await page.getByLabel("Specification 1 name").fill("v1.0");
    await page.getByLabel("Specification 1 value").fill("Wipe clean");
    await page.getByRole("button", { name: "Create product" }).click();
    await page.getByText("A name cannot contain a dot").waitFor();
    await page.getByLabel("Specification 1 name").fill("Care");
    await shot(page, "admin-product-form");
    await page.getByRole("button", { name: "Create product" }).click();
    await page.waitForURL(/\/admin\/catalog\/[a-f0-9]{24}$/);
    id = page.url().split("/").pop();
    const saved = await api("GET", `/admin/products/${id}`, { token: boss.token });
    assert.deepEqual([saved.price, saved.stock, saved.variants.length, saved.images.length, saved.images[1].alt], [2900, 24, 2, 2, "Front view"]);
    assert.deepEqual([saved.attributes.weight_g, saved.specs.Care, saved.tags.length, saved.features.length], [310, "Wipe clean", 2, 2]);
  });

  await step("edits, arranges and removes images, and survives a reload", async () => {
    await page.getByLabel("Short description").fill("Edited");
    await page.getByLabel("Option 1 Price (₹)").fill("3300");
    await page.getByRole("button", { name: "Save changes" }).click();
    await toast(page, "Product updated");
    await page.getByLabel("Move image 1 later").click();
    await toast(page, "Order saved");
    await page.getByLabel("Remove image 2").click();
    await confirm("Remove");
    await toast(page, "Image removed");
    await page.reload();
    assert.equal(await page.getByLabel("Short description").inputValue(), "Edited");
    assert.equal(await page.locator(".admin-image-list li").count(), 1);
    assert.equal(await page.getByRole("button", { name: "Save changes" }).isDisabled(), true);
  });

  await step("warns before leaving unsaved changes", async () => {
    await page.getByLabel("Short description").fill("Unsaved");
    await page.getByRole("link", { name: "Cancel" }).click();
    await confirm("Cancel");
    assert.equal(await page.getByLabel("Short description").inputValue(), "Unsaved");
    await page.getByRole("link", { name: "Cancel" }).click();
    await confirm("Leave");
    await page.waitForURL("**/admin/catalog");
  });

  await step("searches, filters, sorts and pages; the address keeps the choice", async () => {
    await page.getByText(/1 to 20 of \d+ products/).waitFor();
    await page.getByLabel("Next page").click();
    await page.getByText(/21 to \d+ of/).waitFor();
    await page.getByLabel("Search name, brand, SKU or tag").fill("ridge");
    await page.getByText(/1 to 1 of 1 products/).waitFor();
    await page.reload();
    await row("Ridge Runner").waitFor();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.getByLabel("Category", { exact: true }).selectOption("Footwear");
    await page.getByLabel("Sort products").selectOption("price-high");
    await page.waitForURL(/category=Footwear.*sort=price-high|sort=price-high.*category=Footwear/);
    // Two changes before the page is drawn again: both must count.
    await page.evaluate(() => {
      const pick = (label, value) => {
        const el = document.querySelector(`select[aria-label="${label}"]`);
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(el, value);
        el.dispatchEvent(new Event("change", { bubbles: true }));
      };
      pick("Category", "Home");
      pick("Sort products", "price-low");
    });
    await page.waitForURL(/category=Home.*sort=price-low|sort=price-low.*category=Home/);
    await go("/admin/catalog?q=nothing-like-this");
    await page.getByText("No products match").waitFor();
    await shot(page, "admin-catalog-empty");
    await page.locator(".admin-empty").getByRole("button", { name: "Clear filters" }).click();
    await row("Ridge Runner").waitFor();
    await shot(page, "admin-catalog", false);
  });

  await step("duplicates, archives, publishes and deletes one product", async () => {
    await page.getByLabel("Duplicate Ridge Runner", { exact: true }).click();
    await toast(page, "Created the draft Ridge Runner (copy)");
    await page.getByLabel("Archive Ridge Runner", { exact: true }).click();
    await toast(page, "Ridge Runner archived");
    assert.equal((await fetch(`${process.env.E2E_API_URL}/products/${id}`)).status, 404);
    await page.getByLabel("Publish Ridge Runner", { exact: true }).click();
    await toast(page, "Ridge Runner is on sale");
    await page.getByLabel("Delete Ridge Runner (copy)", { exact: true }).click();
    await shot(page, "admin-confirm", false);
    await confirm("Delete");
    await toast(page, "Ridge Runner (copy) deleted");
    await row("Ridge Runner (copy)").waitFor({ state: "detached" });
  });

  await step("changes several products at once", async () => {
    await go("/admin/catalog?category=Home");
    const boxes = page.locator('.admin-table tbody input[type="checkbox"]');
    await boxes.nth(0).check();
    await boxes.nth(1).check();
    await page.getByText("2 products selected").waitFor();
    await page.getByRole("button", { name: "Change category" }).click();
    await page.getByLabel("New category").fill("Living");
    await page.getByRole("dialog").getByRole("button", { name: "Change category" }).click();
    await toast(page, "2 products updated");
    await go("/admin/catalog?category=Living");
    await page.getByLabel("Select all on this page").check();
    await page.locator(".admin-bulk").getByRole("button", { name: "Archive" }).click();
    await toast(page, "2 products updated");
    await go("/admin/catalog?status=archived");
    await page.getByText("1 to 2 of 2 products").waitFor();
    await page.getByLabel("Select all on this page").check();
    await page.locator(".admin-bulk").getByRole("button", { name: "Publish" }).click();
    await toast(page, "2 products updated");
  });

  await step("shoppers choose an option, and pay its price", async () => {
    const shop = await open();
    watch(shop);
    await signIn(shop, shopper);
    await shop.goto(`${BASE_URL}/products/${id}`);
    await shop.locator(".detail-price", { hasText: "3,300" }).waitFor();
    await shot(shop, "shop-options");
    await shop.getByRole("radio", { name: /Black \/ 9/ }).check();
    await shop.locator(".detail-price", { hasText: "2,900" }).waitFor();
    const add = shop.locator(".detail-purchase-box").getByRole("button", { name: /Add to cart/i });
    await add.click();
    await shop.keyboard.press("Escape");
    await shop.getByRole("radio", { name: /Olive \/ 8/ }).check();
    await add.click();
    await shop.goto(`${BASE_URL}/cart`);
    await shop.getByText("Ridge Runner (Black / 9)").first().waitFor();
    await shop.getByText("Ridge Runner (Olive / 8)").first().waitFor();
    await shot(shop, "shop-cart-options");
    const cart = await api("GET", "/cart", { token: shopper.token });
    assert.equal(cart.items.length, 2);
    await shop.goto(`${BASE_URL}/products?q=ridge`);
    await shop.getByText("From ₹2,900").first().waitFor();
    await shop.getByRole("button", { name: "Options" }).first().click();
    await shop.getByRole("dialog").locator(".option-picker").waitFor();
    watch(page);
  });

  await step("works on a phone without sideways scrolling", async () => {
    await page.setViewportSize({ width: 375, height: 812 });
    for (const [path, name] of [["/admin/catalog", "catalog"], [`/admin/catalog/${id}`, "product"], ["/admin/catalog/new", "product-new"]]) {
      await go(path);
      await page.locator(".admin-table, .admin-form").first().waitFor();
      await checkPage(page);
      await shot(page, `admin-phone-${name}`, false);
    }
  });
});
