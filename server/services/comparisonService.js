import mongoose from "mongoose";
import OpenAI from "openai";
import Product from "../models/Product.js";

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
  const avgPrice = products.reduce((sum, p) => sum + p.price, 0) / products.length;

  const allSpecKeys = [
    ...new Set(products.flatMap((p) => Object.keys(normalizeSpecs(p.specs))))
  ];

  const items = products.map((product) => {
    const specs = normalizeSpecs(product.specs);
    const pros = [];
    const cons = [];

    if (product.price === minPrice && minPrice !== maxPrice) {
      pros.push("Lowest price in this comparison");
    }
    if ((product.stock ?? 0) > 0 && product.stock === maxStock && products.some((p) => p.stock !== maxStock)) {
      pros.push(`Highest available stock (${product.stock})`);
    }
    if (Array.isArray(product.features) && product.features.length) {
      pros.push(`${product.features.length} listed feature(s)`);
    }
    if ((product.stock ?? 0) < 1) {
      cons.push("Currently out of stock");
    } else if ((product.stock ?? 0) <= 5) {
      cons.push(`Low stock (${product.stock} left)`);
    }
    if (product.price === maxPrice && minPrice !== maxPrice) {
      cons.push("Highest price in this comparison");
    }
    if (!Object.keys(specs).length) {
      cons.push("No technical specifications listed");
    }

    let valueForMoney = "Balanced option";
    if ((product.stock ?? 0) < 1) {
      valueForMoney = "Unavailable right now";
    } else if (product.price === minPrice && minPrice !== maxPrice) {
      valueForMoney = "Strongest budget value";
    } else if (product.price <= avgPrice) {
      valueForMoney = "Good value relative to compared items";
    } else {
      valueForMoney = "Higher-priced option in this group";
    }

    return {
      id: product._id?.toString() || product.id,
      name: product.name,
      category: product.category,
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
      valueForMoney
    };
  });

  const lowestItem = items.find((i) => i.price === minPrice);
  const inStockItems = items.filter((i) => i.stock > 0);
  const summaryParts = [];
  if (lowestItem) {
    summaryParts.push(`${lowestItem.name} is the most affordable at ₹${lowestItem.price.toLocaleString("en-IN")}.`);
  }
  if (inStockItems.length === items.length) {
    summaryParts.push("All compared products are currently in stock.");
  } else {
    summaryParts.push(`${inStockItems.length} of ${items.length} compared products are currently in stock.`);
  }
  const uniqueCategories = [...new Set(items.map((i) => i.category))];
  summaryParts.push(
    uniqueCategories.length === 1
      ? `All items belong to ${uniqueCategories[0]}.`
      : `These span ${uniqueCategories.join(", ")}, so pick based on intended use.`
  );

  return {
    mode: "deterministic",
    specKeys: allSpecKeys,
    items,
    summary: summaryParts.join(" "),
    highlights: {
      lowestPriceId: lowestItem?.id || null,
      highestStockId: items.find((i) => i.stock === maxStock && maxStock > 0)?.id || null
    }
  };
}

export async function compareProductsByIds(productIds) {
  if (!Array.isArray(productIds) || productIds.length < 2 || productIds.length > 4) {
    return { error: "Select between 2 and 4 products to compare", status: 400 };
  }
  const uniqueIds = [...new Set(productIds.map((id) => String(id).trim()))];
  if (uniqueIds.length < 2) {
    return { error: "Select at least 2 distinct products to compare", status: 400 };
  }
  if (uniqueIds.some((id) => !mongoose.isValidObjectId(id))) {
    return { error: "Every product ID must be a valid identifier", status: 400 };
  }

  const products = await Product.find({ _id: { $in: uniqueIds } }).lean();
  if (products.length < 2) {
    return { error: "Could not find at least 2 matching products", status: 404 };
  }

  const matrix = buildComparisonMatrix(products);

  // Optional live AI comparison summary strictly grounded in catalog facts.
  if (process.env.OPENAI_API_KEY) {
    try {
      const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 12000 });
      const facts = matrix.items
        .map((i) => `- ${i.name} | ${i.category} | INR ${i.price} | ${i.availability} (${i.stock}) | Features: ${i.features.join(", ") || "none listed"}`)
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
