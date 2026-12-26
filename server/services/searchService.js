const STOP_WORDS = new Set([
  "a", "an", "and", "are", "best", "buy", "for", "from", "get", "good",
  "great", "i", "in", "is", "it", "items", "looking", "me", "my", "need",
  "of", "on", "or", "product", "products", "show", "some", "suitable",
  "that", "the", "this", "to", "want", "with", "within", "your"
]);

const SYNONYM_GROUPS = [
  ["sneakers", "sneaker", "shoes", "shoe", "footwear", "kicks", "running", "walking", "trainers", "knit"],
  ["tote", "bag", "bags", "carryall", "backpack", "commute", "college", "student", "students", "errands", "accessories", "accessory"],
  ["lamp", "light", "lighting", "desk", "study", "studying", "reading", "office", "home", "workspace", "wfh", "focus"],
  ["headphones", "headphone", "earphones", "earbuds", "audio", "wireless", "music", "sound", "study", "studying", "wfh", "calls"],
  ["sleeve", "laptop", "case", "cover", "tech", "work", "working", "college", "student", "students", "travel", "accessories"],
  ["mug", "cup", "ceramic", "coffee", "tea", "pour-over", "gift", "gifts", "kitchen", "home", "desk"],
  ["gift", "gifts", "present", "minimal", "everyday", "essential", "essentials"]
];

const CATEGORY_ALIASES = {
  footwear: ["footwear", "shoe", "shoes", "sneaker", "sneakers", "kicks", "trainer", "trainers"],
  accessories: ["accessories", "accessory", "bag", "bags", "tote", "carryall", "sleeve", "case"],
  home: ["home", "lamp", "light", "lighting", "desk", "mug", "cup", "decor", "workspace"],
  electronics: ["electronics", "audio", "headphone", "headphones", "earbuds", "earphones", "wireless", "tech", "gadget"]
};

const CONCEPT_MAP = new Map();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    if (!CONCEPT_MAP.has(term)) CONCEPT_MAP.set(term, new Set());
    for (const related of group) {
      if (related !== term) CONCEPT_MAP.get(term).add(related);
    }
  }
}

export function tokenize(text) {
  if (typeof text !== "string") return [];
  return text
    .toLowerCase()
    .replace(/[₹,]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function parseRupeeNumber(raw, suffix) {
  const num = Number(String(raw).replace(/,/g, ""));
  if (!Number.isFinite(num) || num < 0) return null;
  if (suffix && suffix.toLowerCase() === "k") return Math.round(num * 1000);
  return Math.round(num);
}

export function parseNaturalLanguageQuery(rawQuery, availableCategories = []) {
  const query = typeof rawQuery === "string" ? rawQuery.trim() : "";
  const lower = query.toLowerCase();

  let minPrice = null;
  let maxPrice = null;
  let inStockOnly = false;
  let budgetIntent = null;
  let detectedCategory = null;

  // Between X and Y
  const betweenMatch = lower.match(/\bbetween\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?\s*(?:and|to|-)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?\b/i);
  if (betweenMatch) {
    const a = parseRupeeNumber(betweenMatch[1], betweenMatch[2]);
    const b = parseRupeeNumber(betweenMatch[3], betweenMatch[4]);
    if (a !== null && b !== null) {
      minPrice = Math.min(a, b);
      maxPrice = Math.max(a, b);
    }
  }

  if (maxPrice === null) {
    const underMatch = lower.match(/\b(?:under|below|less than|upto|up to|max|budget(?: of)?|within)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?\b/i);
    if (underMatch) {
      maxPrice = parseRupeeNumber(underMatch[1], underMatch[2]);
    }
  }

  if (minPrice === null) {
    const aboveMatch = lower.match(/\b(?:above|over|more than|min|at least|starting)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?\b/i);
    if (aboveMatch) {
      minPrice = parseRupeeNumber(aboveMatch[1], aboveMatch[2]);
    }
  }

  if (/\b(affordable|cheap|budget|value|pocket-friendly|inexpensive)\b/i.test(lower)) {
    budgetIntent = "affordable";
  } else if (/\b(premium|luxury|high-end|expensive)\b/i.test(lower)) {
    budgetIntent = "premium";
  }

  if (/\b(in stock|available now|available)\b/i.test(lower)) {
    inStockOnly = true;
  }

  // Strip numeric budget fragments before extracting semantic tokens.
  const cleanedForTokens = lower
    .replace(/\bbetween\s*(?:₹|rs\.?|inr)?\s*[\d,]+(?:\.\d+)?\s*k?\s*(?:and|to|-)\s*(?:₹|rs\.?|inr)?\s*[\d,]+(?:\.\d+)?\s*k?\b/gi, " ")
    .replace(/\b(?:under|below|less than|upto|up to|max|budget(?: of)?|within|above|over|more than|min|at least|starting)\s*(?:₹|rs\.?|inr)?\s*[\d,]+(?:\.\d+)?\s*k?\b/gi, " ")
    .replace(/\b(?:rs\.?|inr|rupees?)\b/gi, " ");

  const rawTokens = tokenize(cleanedForTokens).filter((t) => !/^\d+$/.test(t));

  // Match category directly against real catalog categories or aliases.
  const normalizedAvailable = new Map(availableCategories.map((c) => [c.toLowerCase(), c]));
  for (const token of rawTokens) {
    if (normalizedAvailable.has(token)) {
      detectedCategory = normalizedAvailable.get(token);
      break;
    }
  }
  if (!detectedCategory) {
    for (const [aliasKey, aliases] of Object.entries(CATEGORY_ALIASES)) {
      if (normalizedAvailable.has(aliasKey) && rawTokens.some((t) => aliases.includes(t))) {
        detectedCategory = normalizedAvailable.get(aliasKey);
        break;
      }
    }
  }

  const expandedTerms = new Set();
  for (const token of rawTokens) {
    const related = CONCEPT_MAP.get(token);
    if (related) {
      for (const term of related) expandedTerms.add(term);
    }
  }

  return {
    originalQuery: query,
    tokens: rawTokens,
    expandedTerms: [...expandedTerms],
    minPrice,
    maxPrice,
    budgetIntent,
    detectedCategory,
    inStockOnly
  };
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function isFuzzyMatch(queryToken, targetToken) {
  if (queryToken.length < 4 || targetToken.length < 4) return false;
  if (targetToken.includes(queryToken) || queryToken.includes(targetToken)) return true;
  const maxDistance = queryToken.length >= 7 ? 2 : 1;
  return levenshtein(queryToken, targetToken) <= maxDistance;
}

export function buildProductCorpus(product) {
  const specsText =
    product.specs instanceof Map
      ? [...product.specs.entries()].map(([k, v]) => `${k} ${v}`).join(" ")
      : product.specs && typeof product.specs === "object"
        ? Object.entries(product.specs).map(([k, v]) => `${k} ${v}`).join(" ")
        : "";
  const text = [
    product.name || "",
    product.category || "",
    product.description || "",
    ...(Array.isArray(product.tags) ? product.tags : []),
    ...(Array.isArray(product.features) ? product.features : []),
    specsText
  ].join(" ");
  return {
    nameTokens: new Set(tokenize(product.name || "")),
    categoryTokens: new Set(tokenize(product.category || "")),
    tagTokens: new Set(tokenize((product.tags || []).join(" "))),
    allTokens: new Set(tokenize(text)),
    lowerName: (product.name || "").toLowerCase(),
    lowerCategory: (product.category || "").toLowerCase()
  };
}

export function searchProductsHybrid(products, rawQuery, filters = {}) {
  const categories = [...new Set(products.map((p) => p.category).filter(Boolean))];
  const parsed = parseNaturalLanguageQuery(rawQuery, categories);

  const effectiveCategory = filters.category && filters.category !== "All"
    ? filters.category
    : parsed.detectedCategory;
  const effectiveMinPrice = Number.isFinite(filters.minPrice) ? filters.minPrice : parsed.minPrice;
  const effectiveMaxPrice = Number.isFinite(filters.maxPrice) ? filters.maxPrice : parsed.maxPrice;
  const effectiveInStock = Boolean(filters.inStockOnly || parsed.inStockOnly);

  const hasSemanticTerms = parsed.tokens.length > 0;
  const scored = [];

  for (const product of products) {
    const reasons = [];
    let score = 0;

    if (effectiveCategory && product.category.toLowerCase() !== effectiveCategory.toLowerCase()) {
      continue;
    }
    if (effectiveMinPrice !== null && product.price < effectiveMinPrice) {
      continue;
    }
    if (effectiveMaxPrice !== null && product.price > effectiveMaxPrice) {
      continue;
    }
    if (effectiveInStock && (product.stock ?? 0) < 1) {
      continue;
    }

    const corpus = buildProductCorpus(product);

    if (hasSemanticTerms) {
      let exactHits = 0;
      let fuzzyHits = 0;
      let synonymHits = 0;

      for (const token of parsed.tokens) {
        if (corpus.nameTokens.has(token)) {
          score += 6;
          exactHits += 1;
        } else if (corpus.categoryTokens.has(token)) {
          score += 5;
          exactHits += 1;
        } else if (corpus.tagTokens.has(token)) {
          score += 4;
          exactHits += 1;
        } else if (corpus.allTokens.has(token)) {
          score += 2.5;
          exactHits += 1;
        } else {
          // Fuzzy check for typos like "sneekers", "desklamp", "collage".
          const matchedFuzzy = [...corpus.allTokens].some((candidate) => isFuzzyMatch(token, candidate));
          if (matchedFuzzy) {
            score += 2.2;
            fuzzyHits += 1;
          }
        }
      }

      for (const synonym of parsed.expandedTerms) {
        if (corpus.nameTokens.has(synonym) || corpus.tagTokens.has(synonym)) {
          score += 2.2;
          synonymHits += 1;
        } else if (corpus.categoryTokens.has(synonym) || corpus.allTokens.has(synonym)) {
          score += 1.4;
          synonymHits += 1;
        }
      }

      // Include query substring bonus for multi-word phrases
      if (parsed.originalQuery && corpus.lowerName.includes(parsed.originalQuery.toLowerCase())) {
        score += 4;
      }

      if (exactHits > 0) reasons.push("Matches your search");
      if (synonymHits > 0) reasons.push("Semantic intent match");
      if (fuzzyHits > 0) reasons.push("Typo-tolerant match");

      // Only drop non-matching items when there are actual lexical/concept tokens AND no explicit category/budget constraint carried the query
      if (score === 0 && !effectiveCategory && effectiveMaxPrice === null && !parsed.budgetIntent) {
        continue;
      }
      if (score === 0 && effectiveCategory) {
        score += 1;
      }
    } else {
      score += 1;
    }

    if (effectiveCategory) reasons.push(`Category: ${product.category}`);
    if (effectiveMaxPrice !== null) reasons.push(`Within ₹${effectiveMaxPrice.toLocaleString("en-IN")}`);
    if ((product.stock ?? 0) > 0) score += 0.5;

    if (parsed.budgetIntent === "affordable") {
      score += Math.max(0, 3 - product.price / 1500);
      reasons.push("Budget-friendly option");
    } else if (parsed.budgetIntent === "premium") {
      score += Math.min(3, product.price / 1500);
    }

    scored.push({
      product,
      score: Math.round(score * 100) / 100,
      matchReasons: [...new Set(reasons)]
    });
  }

  // Sort by relevance score, then affordable/premium preference, then availability.
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (parsed.budgetIntent === "affordable") return a.product.price - b.product.price;
    if (parsed.budgetIntent === "premium") return b.product.price - a.product.price;
    return (b.product.stock > 0 ? 1 : 0) - (a.product.stock > 0 ? 1 : 0);
  });

  // Helpful suggestions when query yields zero exact/constrained matches.
  let suggestions = [];
  if (!scored.length && products.length) {
    const relaxedBudget = products
      .filter((p) => !effectiveCategory || p.category.toLowerCase() === effectiveCategory.toLowerCase())
      .sort((a, b) => a.price - b.price)
      .slice(0, 3);
    suggestions = (relaxedBudget.length ? relaxedBudget : products.slice(0, 3)).map((p) => ({
      id: p._id?.toString() || p.id,
      name: p.name,
      category: p.category,
      price: p.price,
      stock: p.stock,
      reason: effectiveMaxPrice !== null ? "Closest option if you adjust your budget" : "Available in catalog"
    }));
  }

  return {
    mode: "hybrid-local",
    note: "Deterministic natural-language intent, synonym expansion, and fuzzy matching over live catalog data (no paid embedding API required).",
    interpreted: {
      query: parsed.originalQuery,
      category: effectiveCategory || null,
      minPrice: effectiveMinPrice,
      maxPrice: effectiveMaxPrice,
      budgetIntent: parsed.budgetIntent,
      inStockOnly: effectiveInStock,
      expandedTerms: parsed.expandedTerms.slice(0, 8)
    },
    availableCategories: categories,
    totalMatches: scored.length,
    results: scored,
    suggestions
  };
}
