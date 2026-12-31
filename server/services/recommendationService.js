import mongoose from "mongoose";
import Cart from "../models/Cart.js";
import Order from "../models/Order.js";
import Product, { ON_SALE } from "../models/Product.js";
import ProductView from "../models/ProductView.js";
import { FAMILIES } from "../data/families.js";
import { familyOf } from "./familyService.js";
import { buildProductCorpus } from "./searchService.js";

/** Minimum content similarity required before showing an item as "Similar". */
export const SIMILAR_THRESHOLD = 0.22;

function jaccard(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  return intersection / (setA.size + setB.size - intersection);
}

/**
 * Computes weighted content-based similarity between two catalog products.
 * Price closeness acts strictly as a secondary tie-breaker ONLY when the pair
 * already shares category, tag, or feature/description overlap — preventing
 * unrelated items (e.g. sneakers & headphones) from matching solely on price.
 */
export function computeProductSimilarity(source, candidate) {
  if (String(source._id || source.id) === String(candidate._id || candidate.id)) return 0;
  const a = buildProductCorpus(source);
  const b = buildProductCorpus(candidate);

  const sameCategory = Boolean(a.lowerCategory && a.lowerCategory === b.lowerCategory);
  const tagOverlap = jaccard(a.tagTokens, b.tagTokens);
  const tokenOverlap = jaccard(a.allTokens, b.allTokens);

  if (!sameCategory && tagOverlap === 0 && tokenOverlap === 0) {
    return 0;
  }

  let score = 0;
  if (sameCategory) score += 0.5;
  // Another pair of headphones is closer to headphones than a speaker from the same department.
  const family = familyOf(source);
  if (family && family === familyOf(candidate)) score += 0.3;
  score += tagOverlap * 0.3;
  score += tokenOverlap * 0.2;

  const maxPrice = Math.max(source.price || 0, candidate.price || 0, 1);
  const priceCloseness = 1 - Math.abs((source.price || 0) - (candidate.price || 0)) / maxPrice;
  score += priceCloseness * 0.08;

  return Math.round(score * 1000) / 1000;
}

export async function getSimilarProducts(productId, limit = 4) {
  if (!mongoose.isValidObjectId(productId)) return [];
  const target = await Product.findOne({ _id: productId, ...ON_SALE }).lean();
  if (!target) return [];

  const candidates = await Product.find({ _id: { $ne: target._id }, ...ON_SALE }).lean();
  return rankSimilar(target, candidates, limit);
}

const rupees = (n) => `₹${n.toLocaleString("en-IN")}`;

/** Closest matches, with the nearest cheaper and dearer product of the same family always among them. */
export function rankSimilar(target, candidates, limit = 4) {
  const family = familyOf(target);
  const scored = candidates
    .map((candidate) => ({ candidate, similarity: computeProductSimilarity(target, candidate), sameFamily: Boolean(family) && familyOf(candidate) === family }))
    .filter((entry) => entry.similarity >= SIMILAR_THRESHOLD)
    .sort((a, b) => b.sameFamily - a.sameFamily || (b.candidate.stock > 0) - (a.candidate.stock > 0) || b.similarity - a.similarity);
  const siblings = scored.filter((e) => e.sameFamily && e.candidate.stock > 0);
  const cheaper = siblings.filter((e) => e.candidate.price < target.price).sort((a, b) => b.candidate.price - a.candidate.price)[0];
  const dearer = siblings.filter((e) => e.candidate.price > target.price).sort((a, b) => a.candidate.price - b.candidate.price)[0];
  const picked = [...new Set([cheaper, dearer, ...scored].filter(Boolean))].slice(0, limit);

  return picked.map((entry) => {
    const { candidate, similarity, sameFamily } = entry;
    const gap = Math.abs(candidate.price - target.price);
    const reason = sameFamily && gap
      ? `${rupees(gap)} ${candidate.price < target.price ? "less" : "more"}`
      : sameFamily ? `Also in ${FAMILIES[family].name}`
        : candidate.category.toLowerCase() === target.category.toLowerCase() ? `More in ${candidate.category}` : "Pairs well by features";
    return { ...candidate, id: candidate._id?.toString() || candidate.id, similarity, reason };
  });
}

export async function getPopularProducts(limit = 4) {
  const products = await Product.find(ON_SALE)
    .sort({ soldCount: -1, viewCount: -1, stock: -1, createdAt: -1 })
    .limit(limit)
    .lean();

  return products.map((product) => {
    const hasOrders = (product.soldCount || 0) > 0;
    const hasViews = (product.viewCount || 0) > 0;
    return {
      ...product,
      id: product._id.toString(),
      reason: hasOrders
        ? "Others have ordered this"
        : hasViews
          ? "Popular right now"
          : product.stock > 0
            ? "In stock"
            : ""
    };
  });
}

export async function getRecommendationsForUser({ userId = null, recentIds = [], limit = 4 } = {}) {
  const allProducts = await Product.find(ON_SALE).lean();
  if (!allProducts.length) {
    return { strategy: "empty", recommendedForYou: [], recentlyViewed: [], popular: [], youMayAlsoLike: [] };
  }

  const productById = new Map(allProducts.map((p) => [p._id.toString(), p]));
  const interactedIds = new Set();
  const anchorProducts = [];
  let recentlyViewed = [];

  if (userId && mongoose.isValidObjectId(userId)) {
    const [views, cart, orders] = await Promise.all([
      ProductView.find({ user: userId }).sort({ viewedAt: -1 }).limit(8).lean(),
      Cart.findOne({ user: userId }).lean(),
      Order.find({ user: userId, status: { $ne: "cancelled" } }).sort({ createdAt: -1 }).limit(10).lean()
    ]);

    for (const v of views) {
      const p = productById.get(v.product.toString());
      if (p) {
        recentlyViewed.push({ ...p, id: p._id.toString(), viewedAt: v.viewedAt });
        interactedIds.add(p._id.toString());
        anchorProducts.push({ product: p, weight: 1.0, label: `Similar to ${p.name}` });
      }
    }

    if (cart?.items?.length) {
      for (const item of cart.items) {
        const p = productById.get(item.product.toString());
        if (p) {
          interactedIds.add(p._id.toString());
          anchorProducts.push({ product: p, weight: 1.5, label: "Pairs with your cart" });
        }
      }
    }

    for (const order of orders) {
      for (const item of order.items || []) {
        const p = productById.get(String(item.product));
        if (p) {
          interactedIds.add(p._id.toString());
          anchorProducts.push({ product: p, weight: 2.0, label: "Based on past orders" });
        }
      }
    }
  }

  if (!recentlyViewed.length && Array.isArray(recentIds)) {
    for (const rawId of recentIds.slice(0, 8)) {
      if (typeof rawId === "string" && productById.has(rawId)) {
        const p = productById.get(rawId);
        if (!recentlyViewed.some((r) => r.id === rawId)) {
          recentlyViewed.push({ ...p, id: p._id.toString() });
        }
        if (!interactedIds.has(rawId)) {
          interactedIds.add(rawId);
          anchorProducts.push({ product: p, weight: 1.0, label: `Similar to ${p.name}` });
        }
      }
    }
  }

  const popular = await getPopularProducts(limit);

  if (!anchorProducts.length) {
    return {
      strategy: "cold-start",
      recommendedForYou: popular,
      recentlyViewed: [],
      popular,
      youMayAlsoLike: popular
    };
  }

  const candidateScores = new Map();
  for (const candidate of allProducts) {
    const id = candidate._id.toString();
    let bestScore = 0;
    let bestReason = "Popular right now";

    for (const anchor of anchorProducts) {
      if (id === anchor.product._id.toString()) continue;
      const rawSim = computeProductSimilarity(anchor.product, candidate);
      if (rawSim < SIMILAR_THRESHOLD) continue;
      const weighted = rawSim * anchor.weight;
      if (weighted > bestScore) {
        bestScore = weighted;
        bestReason = anchor.label;
      }
    }

    if (bestScore > 0) {
      const noveltyBoost = interactedIds.has(id) ? 0.85 : 1.15;
      const stockBoost = candidate.stock > 0 ? 1.05 : 0.7;
      candidateScores.set(id, {
        product: candidate,
        score: Math.round(bestScore * noveltyBoost * stockBoost * 1000) / 1000,
        reason: bestReason
      });
    }
  }

  const recommended = [...candidateScores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => ({
      ...entry.product,
      id: entry.product._id.toString(),
      score: entry.score,
      reason: entry.reason
    }));

  const finalRecommended = recommended.length ? recommended : popular;
  const recommendedIds = new Set(finalRecommended.map((p) => p.id));
  const youMayAlsoLike = popular.filter((p) => !recommendedIds.has(p.id)).slice(0, limit);

  return {
    strategy: userId ? "personalized-content-based" : "session-content-based",
    recommendedForYou: finalRecommended,
    recentlyViewed: recentlyViewed.slice(0, limit),
    popular,
    youMayAlsoLike: youMayAlsoLike.length ? youMayAlsoLike : popular
  };
}
