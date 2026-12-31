import { FAMILIES } from "../data/families.js";
import { familyOf, formatValue } from "./familyService.js";

const rupees = (n) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** One sentence of value per family. Families without a fair single measure are left out. */
const VALUE_MEASURE = {
  headphones: { key: "battery_h", per: 1, label: "per hour of battery life" },
  earbuds: { key: "battery_with_case_h", per: 1, label: "per hour of battery with case" },
  speakers: { key: "power_w", per: 1, label: "per watt" },
  backpacks: { key: "capacity_l", per: 1, label: "per litre" },
  totes: { key: "capacity_l", per: 1, label: "per litre" },
  mugs: { key: "capacity_ml", per: 100, label: "per 100 ml" },
  "desk-lamps": { key: "brightness_lm", per: 100, label: "per 100 lumens" }
};

const specsOf = (p) => (p.specs instanceof Map ? Object.fromEntries(p.specs) : p.specs || {});
const idOf = (p) => p._id?.toString() || p.id;
const differs = (cells) => new Set(cells.map((c) => c.value ?? null).map(String)).size > 1;

/** Definitions that every family in the comparison shares, with the same meaning. */
function sharedDefinitions(families) {
  const [first, ...others] = families.map((f) => FAMILIES[f]?.attributes || {});
  return Object.entries(first || {}).filter(([key, def]) =>
    others.every((o) => o[key] && o[key].label === def.label && o[key].type === def.type && o[key].unit === def.unit));
}

export function buildRows(products) {
  const families = products.map(familyOf);
  const distinct = [...new Set(families)];
  const family = distinct.length === 1 ? distinct[0] : null;
  const typed = products.some((p) => p.attributes && Object.keys(p.attributes).length);
  const definitions = typed && !distinct.includes(null) ? sharedDefinitions(distinct) : [];

  const rows = definitions
    .map(([key, def]) => {
      const cells = products.map((p) => {
        const value = p.attributes?.[key];
        return { id: idOf(p), value: value ?? null, text: formatValue(def, value), listed: value !== undefined && value !== null };
      });
      return { key, label: def.label, type: def.type, unit: def.unit || "", better: def.better || null, cells, differs: differs(cells) };
    })
    .filter((row) => row.cells.some((c) => c.listed));

  // Products described in free text only: line up the names they have in common use.
  if (!rows.length) {
    for (const label of new Set(products.flatMap((p) => Object.keys(specsOf(p))))) {
      const cells = products.map((p) => {
        const value = specsOf(p)[label];
        return { id: idOf(p), value: value ?? null, text: value || "Not listed", listed: Boolean(value) };
      });
      rows.push({ key: `spec:${label}`, label, type: "text", unit: "", better: null, cells, differs: differs(cells) });
    }
  }
  for (const row of rows) row.bestIds = bestIds(row);
  return { family, familyName: family ? FAMILIES[family].name : null, rows };
}

/** Best products in a row that has a clear direction; empty when all are equal or nothing is known. */
function bestIds(row) {
  if (!row.better || !row.differs) return [];
  const listed = row.cells.filter((c) => c.listed);
  if (listed.length < 2) return [];
  const score = (c) => Number(c.value) * (row.better === "more" ? 1 : -1);
  const best = Math.max(...listed.map(score));
  const winners = listed.filter((c) => score(c) === best);
  return winners.length === listed.length ? [] : winners.map((c) => c.id);
}

const withUnit = (row, n) => `${Number(n.toFixed(1)).toLocaleString("en-IN")}${row.unit ? ` ${row.unit}` : ""}`;

/** Advantages and drawbacks of one product, each naming the value behind it. */
export function prosAndCons(id, rows) {
  const pros = [];
  const cons = [];
  for (const row of rows) {
    const mine = row.cells.find((c) => c.id === id);
    const others = row.cells.filter((c) => c.id !== id && c.listed);
    if (!row.better || !mine?.listed || !others.length) continue;
    const label = row.label.toLowerCase();
    if (row.type === "boolean") {
      if (mine.value && others.some((c) => !c.value)) pros.push(row.label);
      if (!mine.value && others.some((c) => c.value)) cons.push(/^(insulated|dimmable|water|dishwasher)/i.test(row.label) ? `Not ${label}` : `No ${label}`);
      continue;
    }
    const values = others.map((c) => c.value);
    const more = row.better === "more";
    const [bestOther, worstOther] = more ? [Math.max(...values), Math.min(...values)] : [Math.min(...values), Math.max(...values)];
    const gap = (other) => withUnit(row, Math.abs(mine.value - other));
    if (more ? mine.value > bestOther : mine.value < bestOther) pros.push(`${row.label}: ${mine.text}, ${gap(bestOther)} ${more ? "more" : "less"} than the next`);
    else if (more ? mine.value < worstOther : mine.value > worstOther) cons.push(`${row.label}: ${mine.text}, the ${more ? "lowest" : "highest"} here`);
  }
  return { pros, cons };
}

export function valueFor(product, family, { min, max }) {
  const measure = VALUE_MEASURE[family];
  const amount = product.attributes?.[measure?.key];
  if (measure && amount > 0) return `${rupees(Math.round((product.price / amount) * measure.per * 100) / 100)} ${measure.label}`;
  if (min === max) return "Same price as the others";
  return product.price === min ? "Lowest price here" : `${rupees(product.price - min)} more than the lowest price`;
}

/**
 * What a shopper can choose as important. Scores run from 0 (weakest here) to 1 (strongest here);
 * a value that is not listed counts as 0 and is reported as unknown.
 */
export function buildPriorities(products, rows) {
  const scale = (key, label, cells, better) => {
    const listed = cells.filter((c) => c.value !== null).map((c) => Number(c.value));
    const [low, high] = [Math.min(...listed), Math.max(...listed)];
    if (listed.length < 2 || low === high) return null;
    return {
      key, label,
      scores: Object.fromEntries(cells.map((c) => [c.id, c.value === null ? 0 : Math.round(((better === "more" ? Number(c.value) - low : high - Number(c.value)) / (high - low)) * 1000) / 1000])),
      unknown: cells.filter((c) => c.value === null).map((c) => c.id)
    };
  };
  return [
    scale("price", "Lower price", products.map((p) => ({ id: idOf(p), value: p.price })), "less"),
    ...rows.filter((r) => r.better).map((r) => scale(r.key, r.better === "less" ? `Lower ${r.label.toLowerCase()}` : r.label, r.cells, r.better))
  ].filter(Boolean);
}
