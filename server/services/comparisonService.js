import mongoose from "mongoose";
import OpenAI from "openai";
import Product, { ON_SALE } from "../models/Product.js";
import { buildPriorities, buildRows, prosAndCons, valueFor } from "./comparisonFacts.js";
import { rupees } from "./money.js";

function normalizeSpecs(specs) {
  if (!specs) return {};
  if (specs instanceof Map) return Object.fromEntries(specs.entries());
  if (typeof specs === "object") return { ...specs };
  return {};
}

export function buildComparisonMatrix(products) {
  if (!Array.isArray(products) || products.length < 2) {
    return null;
  }

  const minPrice = Math.min(...products.map((p) => p.price));
  const maxPrice = Math.max(...products.map((p) => p.price));
  const maxStock = Math.max(...products.map((p) => p.stock ?? 0));
  const { family, familyName, rows } = buildRows(products);

  const allSpecKeys = [
    ...new Set(products.flatMap((p) => Object.keys(normalizeSpecs(p.specs))))
  ];

  const items = products.map((product) => {
    const specs = normalizeSpecs(product.specs);
    const id = product._id?.toString() || product.id;
    const { pros, cons } = prosAndCons(id, rows);

    if (minPrice !== maxPrice) {
      if (product.price === minPrice) pros.unshift("Lowest price in this comparison");
      if (product.price === maxPrice) cons.unshift("Highest price in this comparison");
    }
    if ((product.stock ?? 0) < 1) cons.unshift("Currently out of stock");
    else if (product.stock <= 5) cons.push(`Low stock (${product.stock} left)`);
    if (!Object.keys(specs).length && !Object.keys(product.attributes || {}).length) cons.push("No specifications listed");

    return {
      id,
      name: product.name,
      category: product.category,
      catalogKey: product.catalogKey,
      image: product.image || "",
      images: product.images || [],
      demoSpecs: Boolean(product.demoSpecs),
      price: product.price,
      stock: product.stock ?? 0,
      availability: (product.stock ?? 0) > 0 ? "In stock" : "Out of stock",
      ratingAverage: product.ratingCount > 0 ? product.ratingAverage : null,
      ratingCount: product.ratingCount || 0,
      description: product.description || "",
      features: Array.isArray(product.features) ? product.features : [],
      specs,
      pros,
      cons,
      valueForMoney: valueFor(product, family, { min: minPrice, max: maxPrice })
    };
  });

  const lowestItem = items.find((i) => i.price === minPrice);
  const inStockItems = items.filter((i) => i.stock > 0);
  const summaryParts = [];
  if (lowestItem) {
    summaryParts.push(`${lowestItem.name} is the most affordable at ${rupees(lowestItem.price)}.`);
  }
  if (inStockItems.length === items.length) {
    summaryParts.push("All compared products are currently in stock.");
  } else {
    summaryParts.push(`${inStockItems.length} of ${items.length} compared products are currently in stock.`);
  }
  // One fact per product group: the biggest clear lead in the family's first measurable value.
  const lead = rows.find((row) => row.type === "number" && row.bestIds.length === 1);
  if (lead) {
    const cell = lead.cells.find((c) => c.id === lead.bestIds[0]);
    summaryParts.push(`${items.find((i) => i.id === cell.id).name} leads on ${lead.label.toLowerCase()} with ${cell.text}.`);
  }
  if (!family) summaryParts.push("These are different kinds of products, so only the values they share are lined up.");

  return {
    mode: "deterministic",
    family,
    familyName,
    rows,
    priorities: buildPriorities(products, rows),
    specKeys: allSpecKeys,
    items,
    summary: summaryParts.join(" "),
    highlights: {
      lowestPriceId: lowestItem?.id || null,
      highestStockId: items.find((i) => i.stock === maxStock && maxStock > 0)?.id || null
    }
  };
}

export async function compareProductsByIds(productIds, { demoProducts = [] } = {}) {
  if (!Array.isArray(productIds) || productIds.length < 2 || productIds.length > 4) {
    return { error: "Select between 2 and 4 products to compare", status: 400 };
  }
  const uniqueIds = [...new Set(productIds.map((id) => String(id).trim()))];
  if (uniqueIds.length < 2) {
    return { error: "Select at least 2 distinct products to compare", status: 400 };
  }
  const connected = mongoose.connection.readyState === 1;
  if (!connected && uniqueIds.every((id) => id.startsWith("demo-"))) {
    const found = uniqueIds.map((id) => demoProducts.find((p) => p.id === id)).filter(Boolean);
    return found.length < 2 ? { error: "Could not find at least 2 matching products", status: 404 } : { data: buildComparisonMatrix(found) };
  }
  if (!connected) {
    return { error: "Database service is temporarily unavailable", status: 503 };
  }
  if (uniqueIds.some((id) => !mongoose.isValidObjectId(id))) {
    return { error: "Every product ID must be a valid identifier", status: 400 };
  }

  const byId = new Map((await Product.find({ _id: { $in: uniqueIds }, ...ON_SALE }).lean()).map((p) => [String(p._id), p]));
  // Keep the order the shopper chose.
  const products = uniqueIds.map((id) => byId.get(id.toLowerCase())).filter(Boolean);
  if (products.length < 2) {
    return { error: "Could not find at least 2 matching products", status: 404 };
  }

  const matrix = buildComparisonMatrix(products);

  // Optional live AI comparison summary strictly grounded in catalog facts.
  if (process.env.OPENAI_API_KEY) {
    try {
      const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 12000 });
      const facts = matrix.items
        .map((i) => `- ${i.name} | ${i.category} | INR ${i.price} | ${i.availability} (${i.stock}) | Features: ${i.features.join(", ") || "none listed"} | ${matrix.rows.map((row) => `${row.label}: ${row.cells.find((c) => c.id === i.id).text}`).join(", ")}`)
        .join("\n");
      const response = await client.responses.create({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        instructions:
          "Compare these products concisely in 2-3 sentences using ONLY the provided facts. Never invent specs, ratings, or reviews.",
        input: `Catalog facts:\n${facts}`
      });
      if (response.output_text?.trim()) {
        matrix.summary = response.output_text.trim();
        matrix.mode = "openai-grounded";
      }
    } catch {
      // Gracefully keep deterministic summary on API error.
    }
  }

  return { data: matrix };
}
