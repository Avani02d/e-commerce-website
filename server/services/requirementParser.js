import { FAMILIES } from "../data/families.js";
import { formatValue } from "./familyService.js";

const FEATURES = [
  { key: "noise_cancelling", pattern: /\bnoise[\s-]?cancell?(?:ing|ation|ed)\b|\banc\b/ },
  { key: "microphone", pattern: /\b(?:microphone|mic)\b/ },
  { key: "insulated", pattern: /\binsulated\b|\bkeeps? (?:drinks? |coffee |tea )?(?:hot|warm)\b/ },
  { key: "lid", pattern: /\blids?\b/ },
  { key: "dishwasher_safe", pattern: /\bdishwasher(?:[\s-]safe)?\b/ },
  { key: "dimmable", pattern: /\bdimmable\b/ },
  { key: "laptop_pocket", pattern: /\blaptop pocket\b/ },
  { key: "water_resistant", pattern: /\bwater[\s-]?(?:proof|resistant)\b|\brain[\s-]?proof\b|\bweather[\s-]?proof\b/ }
];

// "longer battery life" is a wish to rank by, not a limit.
const RANKINGS = [
  { keys: ["battery_with_case_h", "battery_h"], direction: "desc", pattern: /\b(?:long(?:er|est)?|best|better|good|great|most)[\s-]+(?:lasting[\s-]+)?battery(?:[\s-]+life)?\b|\blong[\s-]?lasting\b/ },
  { keys: ["weight_g"], direction: "asc", pattern: /\blight[\s-]?weight\b|\blight(?:er|est)\b/ },
  { keys: ["capacity_l", "capacity_ml"], direction: "desc", pattern: /\b(?:larg(?:e|er|est)|big(?:ger|gest)?|most)[\s-]+capacity\b/ },
  { keys: ["brightness_lm"], direction: "desc", pattern: /\bbright(?:er|est)?\b/ },
  { keys: ["power_w"], direction: "desc", pattern: /\bloud(?:er|est)?\b/ }
];

const wetReady = (rating) => /^IPX?[4-9]/i.test(String(rating || ""));

/** Finds sizes, features and wishes in a query and returns the text without the numbers it used. */
export function parseRequirements(text) {
  let rest = String(text || "").toLowerCase();
  const requirements = [];
  const take = (pattern, build) => {
    rest = rest.replace(pattern, (...m) => {
      const requirement = build(m);
      if (!requirement) return m[0];
      requirements.push(requirement);
      return " ";
    });
  };

  take(/\b(\d{2}(?:\.\d)?)\s*-?\s*(?:inch(?:es)?\b|["”″])/, (m) => {
    const inches = Number(m[1]);
    return inches >= 10 && inches <= 20 ? { key: "fits_up_to_in", op: "min", value: inches, closest: true } : null;
  });
  take(/\b(?:at least |over |more than |minimum )?(\d{1,3})\s*\+?\s*-?\s*(?:h|hrs?|hours?)\b(?:\s+(?:of\s+)?battery(?:\s+life)?)?/, (m) => ({ key: "battery_h", op: "min", value: Number(m[1]) }));
  take(/\b(?:at least |over |more than |minimum )?(\d{1,2})\s*-?\s*(?:l|lit(?:er|re)s?)\b/, (m) => ({ key: "capacity_l", op: "min", value: Number(m[1]) }));
  take(/\b(?:at least |over |more than |minimum )?(\d{2,4})\s*-?\s*ml\b/, (m) => ({ key: "capacity_ml", op: "min", value: Number(m[1]) }));

  for (const { key, pattern } of FEATURES) {
    const found = rest.match(pattern);
    if (!found) continue;
    const without = /\b(?:without|no|not)\s+(?:a\s+|an\s+|any\s+)?$/.test(rest.slice(0, found.index));
    requirements.push({ key, op: "is", value: !without });
  }
  if (/\bover[\s-]ear\b/.test(rest)) requirements.push({ key: "type", op: "text", value: "over-ear" });
  if (/\bon[\s-]ear\b/.test(rest)) requirements.push({ key: "type", op: "text", value: "on-ear" });

  const ranking = RANKINGS.find(({ pattern }) => pattern.test(rest));
  return { rest, requirements, ranking: ranking ? { keys: ranking.keys, direction: ranking.direction } : null };
}

/** true, false, or null when the product does not list the value. */
export function meets(product, { key, op, value }) {
  const attributes = product.attributes || {};
  if (key === "water_resistant" && attributes.water_resistant === undefined) {
    if (attributes.water_rating === undefined) return null;
    return wetReady(attributes.water_rating) === value;
  }
  const actual = attributes[key];
  if (actual === undefined || actual === null) return null;
  if (op === "min") return actual >= value;
  if (op === "is") return actual === value;
  return String(actual).toLowerCase().includes(value);
}

export function rankingValue(product, ranking) {
  const key = ranking?.keys.find((k) => Number.isFinite(product.attributes?.[k]));
  return key ? { key, value: product.attributes[key] } : null;
}

/** "Battery life: 30 h" */
export function describeAttribute(family, key, value) {
  const definition = FAMILIES[family]?.attributes[key];
  return definition ? `${definition.label}: ${formatValue(definition, value)}` : "";
}
