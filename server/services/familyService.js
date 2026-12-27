import { FAMILIES } from "../data/families.js";

/** Words shoppers use for each family. The first matching phrase wins, so longer phrases come first. */
const FAMILY_WORDS = {
  headphones: ["headphone", "headphones", "headset", "headsets"],
  earbuds: ["earbud", "earbuds", "earphone", "earphones"],
  speakers: ["speaker", "speakers"],
  "laptop-sleeves": ["laptop sleeve", "laptop sleeves", "laptop case", "laptop cases", "laptop cover", "laptop covers", "sleeve", "sleeves"],
  backpacks: ["backpack", "backpacks", "rucksack", "rucksacks", "college bag", "college bags", "school bag", "school bags"],
  totes: ["tote", "totes", "tote bag", "tote bags", "shopping bag", "shopping bags"],
  mugs: ["mug", "mugs", "cup", "cups", "tumbler", "tumblers"],
  "desk-lamps": ["desk lamp", "desk lamps", "lamp", "lamps"],
  sneakers: ["sneaker", "sneakers", "shoe", "shoes", "trainers"]
};
const WORD_TO_FAMILY = new Map(Object.entries(FAMILY_WORDS).flatMap(([family, words]) => words.map((w) => [w, family])));

/** Edit distance where two swapped neighbours count as one mistake ("haedphones"). */
export function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) d[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** Families named in a text, with the words that named them. Tolerates typos in words of 6 letters or more. */
export function findFamilies(text) {
  const words = String(text || "").toLowerCase().replace(/[^a-z\s-]/g, " ").split(/[\s-]+/).filter(Boolean);
  const families = new Set();
  const used = new Set();
  const take = (family, ...tokens) => { families.add(family); tokens.forEach((t) => used.add(t)); };
  for (let i = 0; i < words.length; i += 1) {
    const pair = `${words[i]} ${words[i + 1] || ""}`;
    if (WORD_TO_FAMILY.has(pair)) { take(WORD_TO_FAMILY.get(pair), words[i], words[i + 1]); i += 1; continue; }
    if (WORD_TO_FAMILY.has(words[i])) { take(WORD_TO_FAMILY.get(words[i]), words[i]); continue; }
    if (words[i].length < 6) continue;
    const limit = words[i].length >= 8 ? 2 : 1;
    let best = null;
    for (const [word, family] of WORD_TO_FAMILY) {
      if (word.includes(" ") || Math.abs(word.length - words[i].length) > limit) continue;
      const distance = editDistance(words[i], word);
      if (distance <= limit && (!best || distance < best.distance)) best = { family, distance };
    }
    if (best) take(best.family, words[i]);
  }
  return { families: [...families], words: [...used] };
}

/** A product's family. Products without the field are recognised by the last family word in their name. */
export function familyOf(product) {
  if (product?.family && FAMILIES[product.family]) return product.family;
  const words = String(product?.name || "").toLowerCase().split(/[^a-z]+/).filter(Boolean);
  for (let i = words.length - 1; i >= 0; i -= 1) {
    const family = WORD_TO_FAMILY.get(`${words[i - 1]} ${words[i]}`) || WORD_TO_FAMILY.get(words[i]);
    if (family) return family;
  }
  return null;
}

/** Adds what pages need to show: the family's name and labelled specification rows. */
export function withFamily(product) {
  const plain = typeof product.toJSON === "function" ? product.toJSON({ flattenMaps: true }) : product;
  const family = familyOf(plain);
  if (!family) return plain;
  const definitions = FAMILIES[family].attributes;
  const specRows = Object.entries(definitions)
    .filter(([key]) => plain.attributes?.[key] !== undefined)
    .map(([key, def]) => ({ key, label: def.label, text: formatValue(def, plain.attributes[key]) }));
  return { ...plain, family, familyName: FAMILIES[family].name, specRows };
}

export function formatValue(definition, value) {
  if (value === undefined || value === null || value === "") return "Not listed";
  if (definition.type === "boolean") return value ? "Yes" : "No";
  if (definition.type === "number") return `${Number(value).toLocaleString("en-IN")}${definition.unit ? ` ${definition.unit}` : ""}`;
  return String(value);
}

/** Attribute values that fit the family's definition. Anything else is dropped. */
export function cleanAttributes(family, attributes) {
  const definitions = FAMILIES[family]?.attributes;
  if (!definitions || !attributes || typeof attributes !== "object" || Array.isArray(attributes)) return {};
  return Object.fromEntries(
    Object.entries(definitions)
      .map(([key, def]) => [key, attributes[key], def])
      .filter(([, value, def]) =>
        def.type === "number" ? Number.isFinite(value) && value >= 0
          : def.type === "boolean" ? typeof value === "boolean"
            : typeof value === "string" && value.trim() && value.length <= 160)
      .map(([key, value]) => [key, value])
  );
}
