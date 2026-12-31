/** Query values can arrive as arrays or objects. Only plain text gets through. */
export const textParam = (value, max = 120) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export const oneOf = (value, allowed, fallback = "") => (allowed.includes(value) ? value : fallback);

export const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const contains = (value) => new RegExp(escapeRegex(value), "i");

export function pageParams(query = {}, { limit: fallback = 20, max = 100 } = {}) {
  const page = Math.min(10_000, Math.max(1, Number.parseInt(textParam(query.page), 10) || 1));
  const limit = Math.min(max, Math.max(1, Number.parseInt(textParam(query.limit), 10) || fallback));
  return { page, limit, skip: (page - 1) * limit };
}

export const pagination = ({ page, limit }, total) => ({ page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
