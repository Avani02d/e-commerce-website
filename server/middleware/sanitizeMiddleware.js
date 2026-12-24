const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function sanitizeValue(value) {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      value[i] = sanitizeValue(value[i]);
    }
    return value;
  }

  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key) || key.startsWith("$") || key.includes(".")) {
        delete value[key];
      } else {
        value[key] = sanitizeValue(value[key]);
      }
    }
  }

  return value;
}

export function sanitizeRequest(req, _res, next) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    sanitizeValue(req.body);
  }
  if (req.params && typeof req.params === "object") {
    sanitizeValue(req.params);
  }
  // Mutate req.query keys in place for Express 5 compatibility (getter-only property).
  if (req.query && typeof req.query === "object") {
    sanitizeValue(req.query);
  }
  next();
}
