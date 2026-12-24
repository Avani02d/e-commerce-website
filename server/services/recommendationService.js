import mongoose from "mongoose";
import Cart from "../models/Cart.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import ProductView from "../models/ProductView.js";
import { buildProductCorpus } from "./searchService.js";

function jaccard(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  return intersection / (setA.size + setB.size - intersection);
}

export function computeProductSimilarity(source, candidate) {
  if (String(source._id || source.id) === String(candidate._id || candidate.id)) return 0;
  const a = buildProductCorpus(source);
  const b = buildProductCorpus(candidate);

  let score = 0;
  if (a.lowerCategory && a.lowerCategory === b.lowerCategory) score += 0.45;
  score += jaccard(a.tagTokens, b.tagTokens) * 0.3;
  score += jaccard(a.allTokens, b.allTokens) * 0.25;

  const maxPrice = Math.max(source.price || 0, candidate.price || 0, 1);
  const priceCloseness = 1 - Math.abs((source.price || 0) - (candidate.price || 0)) / maxPrice;
  score += priceCloseness * 0.15;

  return Math.round(score * 1000) / 1000;
}

export async function getSimilarProducts(productId, limit = 4) {
  if (!mongoose.isValidObjectId(productId)) return [];
  const target = await Product.findById(productId).lean();
  if (!target) return [];

  const candidates = await Product.find({ _id: { $ne: target._id } }).lean();
  return candidates
    .map((candidate) => {
      const similarity = computeProductSimilarity(target, candidate);
      const sameCategory = candidate.category.toLowerCase() === target.category.toLowerCase();
      return {
        ...candidate,
        id: candidate._id.toString(),
        similarity,
        reason: sameCategory
          ? `Similar in ${candidate.category}`
          : "Complementary pick based on features & price"
      };
    })
    .sort((a, b) => b.similarity - a.similarity || (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0))
    .slice(0, limit);
}

export async function getPopularProducts(limit = 4) {
  const products = await Product.find()
    .sort({ soldCount: -1, viewCount: -1, stock: -1, createdAt: -1 })
    .limit(limit)
    .lean();

  return products.map((product) => {
    const hasActivity = (product.soldCount || 0) > 0 || (product.viewCount || 0) > 0;
    return {
      ...product,
      id: product._id.toString(),
      reason: hasActivity
        ? product.soldCount > 0
          ? `Ordered ${product.soldCount} time(s)`
          : `Viewed ${product.viewCount} time(s)`
        : product.stock > 0
          ? "In stock — featured essential"
          : "Catalog item"
    };
  });
}

export async function getRecommendationsForUser({ userId = null, recentIds = [], limit = 4 } = {}) {
  const allProducts = await Product.find().lean();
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
        anchorProducts.push({ product: p, weight: 1.0, label: `Because you viewed ${p.name}` });
      }
    }

    if (cart?.items?.length) {
      for (const item of cart.items) {
        const p = productById.get(item.product.toString());
        if (p) {
          interactedIds.add(p._id.toString());
          anchorProducts.push({ product: p, weight: 1.5, label: `Matches items in your cart` });
        }
      }
    }

    for (const order of orders) {
      for (const item of order.items || []) {
        const p = productById.get(String(item.product));
        if (p) {
          interactedIds.add(p._id.toString());
          anchorProducts.push({ product: p, weight: 2.0, label: `Based on your past order` });
        }
      }
    }
  }

  // Merge guest recentIds safely (validated against actual catalog).
  if (!recentlyViewed.length && Array.isArray(recentIds)) {
    for (const rawId of recentIds.slice(0, 8)) {
      if (typeof rawId === "string" && productById.has(rawId)) {
        const p = productById.get(rawId);
        if (!recentlyViewed.some((r) => r.id === rawId)) {
          recentlyViewed.push({ ...p, id: p._id.toString() });
        }
        if (!interactedIds.has(rawId)) {
          interactedIds.add(rawId);
          anchorProducts.push({ product: p, weight: 1.0, label: `Because you viewed ${p.name}` });
        }
      }
    }
  }

  const popular = await getPopularProducts(limit);

  // Cold-start strategy when user has no interactions yet.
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
    let bestReason = "Popular in catalog";

    for (const anchor of anchorProducts) {
      if (id === anchor.product._id.toString()) continue;
      const sim = computeProductSimilarity(anchor.product, candidate) * anchor.weight;
      if (sim > bestScore) {
        bestScore = sim;
        bestReason = anchor.label;
      }
    }

    if (bestScore > 0) {
      // Mild preference for non-interacted items and in-stock items.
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
