/** Turns a product into what the form edits, and the form back into what the server accepts. */
let nextKey = 1;
export const newKey = () => `k${nextKey++}`;
const text = (value) => (value === undefined || value === null ? "" : String(value));

export const blankVariant = () => ({ key: newKey(), name: "", colour: "", size: "", sku: "", price: "", stock: "0" });

export function toForm(product = {}) {
  return {
    name: text(product.name), category: text(product.category), subcategory: text(product.subcategory), brand: text(product.brand), family: text(product.family),
    colour: text(product.colour), sku: text(product.sku), shortDescription: text(product.shortDescription), description: text(product.description),
    price: text(product.price), stock: text(product.stock ?? 0), lowStockThreshold: text(product.lowStockThreshold), status: product.status || "active",
    tags: (product.tags || []).join(", "), features: (product.features || []).join("\n"),
    specs: Object.entries(product.specs || {}).map(([name, value]) => ({ key: newKey(), name, value })),
    attributes: Object.fromEntries(Object.entries(product.attributes || {}).map(([k, v]) => [k, text(v)])),
    variants: (product.variants || []).map((v) => ({ key: v._id, _id: v._id, name: v.name, colour: text(v.colour), size: text(v.size), sku: text(v.sku), price: text(v.price), stock: text(v.stock) }))
  };
}

const list = (value, separator) => value.split(separator).map((s) => s.trim()).filter(Boolean);
const number = (value) => (value.trim() === "" ? null : Number(value));

function attributeValues(form, definitions = {}) {
  const values = {};
  for (const [key, def] of Object.entries(definitions)) {
    const raw = (form.attributes[key] ?? "").trim();
    if (raw !== "") values[key] = def.type === "number" ? Number(raw) : def.type === "boolean" ? raw === "true" : raw;
  }
  return values;
}

export function toPayload(form, definitions) {
  const payload = {
    ...Object.fromEntries(["name", "category", "subcategory", "brand", "family", "colour", "sku", "shortDescription", "description", "status"].map((k) => [k, form[k].trim()])),
    lowStockThreshold: number(form.lowStockThreshold),
    tags: list(form.tags, ","), features: list(form.features, "\n"),
    specs: Object.fromEntries(form.specs.filter((s) => s.name.trim() && s.value.trim()).map((s) => [s.name.trim(), s.value.trim()])),
    attributes: attributeValues(form, definitions),
    variants: form.variants.map(({ key, name, colour, size, sku, price, stock, ...rest }) => ({
      ...rest, name: name.trim(), colour: colour.trim(), size: size.trim(), sku: sku.trim(), price: number(price), stock: number(stock)
    }))
  };
  if (!form.variants.length) Object.assign(payload, { price: number(form.price), stock: number(form.stock) });
  return payload;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Only what was edited. Stock changes with every sale, so sending back an untouched number
 * would undo the sales made while the form was open.
 */
export function changedFields(before, after) {
  const changes = Object.fromEntries(Object.entries(after).filter(([key, value]) => !same(value, before[key])));
  if (changes.variants) {
    const old = new Map(before.variants.map((v) => [v._id, v]));
    changes.variants = changes.variants.map(({ stock, ...variant }) => (variant._id && old.get(variant._id)?.stock === stock ? variant : { ...variant, stock }));
  }
  // Values belong to a family, so the server needs both to check them.
  if ("family" in changes) changes.attributes = after.attributes;
  return changes;
}

/** Problems the browser can find. The server checks everything again. Keys match the server's. */
export function findErrors(form, definitions) {
  const errors = {};
  const whole = (value) => /^\d+$/.test(value.trim());
  const amount = (value) => value.trim() !== "" && Number(value) >= 0;
  if (!form.name.trim()) errors.name = "Enter a name";
  if (!form.category.trim()) errors.category = "Enter a category";
  if (form.lowStockThreshold.trim() && !whole(form.lowStockThreshold)) errors.lowStockThreshold = "Enter a whole number, or leave this empty";
  if (list(form.tags, ",").length > 20) errors.tags = "Use up to 20 tags";
  if (list(form.tags, ",").some((t) => t.length > 40)) errors.tags = "A tag can have up to 40 characters";
  if (list(form.features, "\n").length > 15) errors.features = "Use up to 15 features";
  if (list(form.features, "\n").some((f) => f.length > 160)) errors.features = "A feature can have up to 160 characters";
  if (!form.variants.length) {
    if (!amount(form.price)) errors.price = "Enter a price of 0 or more";
    if (!whole(form.stock)) errors.stock = "Enter a whole number of 0 or more";
  }
  const names = new Set();
  form.variants.forEach((v, i) => {
    const name = v.name.trim() || [v.colour, v.size].map((s) => s.trim()).filter(Boolean).join(" / ");
    if (!name) errors[`variants.${i}.name`] = "Enter a name, colour or size";
    else if (names.has(name.toLowerCase())) errors[`variants.${i}.name`] = "Another option has this name";
    names.add(name.toLowerCase());
    if (!amount(v.price)) errors[`variants.${i}.price`] = "Enter a price";
    if (!whole(v.stock)) errors[`variants.${i}.stock`] = "Whole number";
  });
  const specs = new Set();
  form.specs.forEach((s, i) => {
    const name = s.name.trim();
    if (!name && !s.value.trim()) return;
    if (!name || !s.value.trim()) errors[`specs.${i}`] = "Fill in both, or remove this row";
    // MongoDB cannot store these characters in a field name.
    else if (name.includes(".") || name.startsWith("$")) errors[`specs.${i}`] = "A name cannot contain a dot or start with $";
    else if (specs.has(name.toLowerCase())) errors[`specs.${i}`] = "This name is listed twice";
    specs.add(name.toLowerCase());
  });
  for (const [key, def] of Object.entries(definitions || {})) {
    const raw = (form.attributes[key] ?? "").trim();
    if (raw && def.type === "number" && !(Number(raw) >= 0)) errors[`attributes.${key}`] = "Enter a number of 0 or more";
  }
  return errors;
}
