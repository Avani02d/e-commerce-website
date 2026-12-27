import { readFileSync } from "node:fs";
import { CATALOG } from "../data/catalog.js";
import Product from "../models/Product.js";
import { cleanAttributes } from "./familyService.js";

const IMAGES_PER_PRODUCT = 3;

/** The list written by the image import. Without it, products simply have no images yet. */
function readImages() {
  try {
    return JSON.parse(readFileSync(new URL("../data/productImages.json", import.meta.url), "utf8"));
  } catch (error) {
    console.error("[catalog] productImages.json could not be read:", error.message);
    return {};
  }
}

export function imagesFor(key, mapping = readImages()) {
  return (mapping[key] || []).map((entry, i) => ({
    url: `/images/products/${key}/${entry.file}-800.webp`,
    alt: entry.alt,
    assetId: `static:${entry.file}`,
    isPrimary: i === 0,
    widths: entry.widths
  }));
}

/** New products may only be published with all their images. The six existing ones have theirs already. */
export const isComplete = (item, mapping = readImages()) => item.existing || (mapping[item.key] || []).length >= IMAGES_PER_PRODUCT;

function toDocument(item, mapping) {
  const images = imagesFor(item.key, mapping);
  return {
    catalogKey: item.key, name: item.name, brand: item.brand, category: item.category, subcategory: item.subcategory, family: item.family,
    price: item.price, stock: item.stock, colour: item.colour, shortDescription: item.shortDescription, description: item.description,
    features: item.features, tags: item.tags, attributes: cleanAttributes(item.family, item.attributes), demoSpecs: true,
    image: images[0]?.url || "", images
  };
}

/** Catalog as plain objects, for running without a database. */
export function demoCatalog({ includeIncomplete = true, mapping = readImages() } = {}) {
  return CATALOG.filter((item) => includeIncomplete || isComplete(item, mapping)).map((item) => ({ id: `demo-${item.key}`, ...toDocument(item, mapping) }));
}

const isEmpty = (value) => value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length);

/** Only what is missing. Price, stock, name and description are never part of the answer. */
function missingFields(found, wanted) {
  const set = {};
  for (const field of ["catalogKey", "brand", "subcategory", "family", "colour", "shortDescription", "features", "tags"]) {
    if (isEmpty(found[field]) && !isEmpty(wanted[field])) set[field] = wanted[field];
  }
  // Values are comparable only inside the catalog's own family; leave products that were moved elsewhere alone.
  if (!found.family || found.family === wanted.family) {
    const added = Object.entries(wanted.attributes).filter(([key]) => found.attributes?.[key] === undefined);
    for (const [key, value] of added) set[`attributes.${key}`] = value;
    if (added.length && found.demoSpecs === undefined) set.demoSpecs = true;
  }
  const bundledOnly = (found.images || []).every((img) => String(img.assetId || "").startsWith("static:"));
  const customCover = found.image && !String(found.image).startsWith("/images/products/");
  if (wanted.images.length > (found.images || []).length && bundledOnly && !customCover) {
    set.images = wanted.images;
    set.image = wanted.image;
  }
  return set;
}

/**
 * Adds missing catalog products and fills empty fields. Running it twice changes nothing.
 * Without `apply` it only reports.
 */
export async function syncCatalog({ apply = false, includeIncomplete = false, mapping = readImages(), catalog = CATALOG } = {}) {
  const report = { inserted: [], filled: [], unchanged: [], waitingForImages: [], conflicts: [] };
  for (const item of catalog) {
    const wanted = toDocument(item, mapping);
    let found = await Product.findOne({ catalogKey: item.key }).lean();
    if (!found) {
      const sameName = await Product.find({ name: item.name }).limit(2).lean();
      if (sameName.length > 1 || (sameName[0]?.catalogKey && sameName[0].catalogKey !== item.key)) {
        report.conflicts.push(item.key);
        continue;
      }
      [found] = sameName;
    }
    if (found) {
      const set = missingFields(found, wanted);
      if (!Object.keys(set).length) { report.unchanged.push(item.key); continue; }
      if (apply) await Product.updateOne({ _id: found._id }, { $set: set });
      report.filled.push({ key: item.key, id: String(found._id), fields: Object.keys(set) });
      continue;
    }
    if (!includeIncomplete && !isComplete(item, mapping)) { report.waitingForImages.push(item.key); continue; }
    let id = null;
    if (apply) {
      const saved = await Product.findOneAndUpdate({ catalogKey: item.key }, { $setOnInsert: wanted }, { upsert: true, returnDocument: "after", setDefaultsOnInsert: true });
      id = String(saved._id);
    }
    report.inserted.push({ key: item.key, id });
  }
  return report;
}
