import crypto from "node:crypto";

const GOOGLE_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const ALLOWED_ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);

let cachedKeys = null;
let cacheExpiresAt = 0;
let customVerifier = null;

/** Test-only hook to inject a deterministic verifier for unit/integration tests. */
export function setGoogleTokenVerifier(fn) {
  customVerifier = fn;
}

function decodeBase64Url(segment) {
  return Buffer.from(segment, "base64url");
}

async function fetchGoogleJwks({ forceRefresh = false } = {}) {
  if (!forceRefresh && cachedKeys && Date.now() < cacheExpiresAt) return cachedKeys;
  const response = await fetch(GOOGLE_CERTS_URL, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) {
    throw new Error("Unable to fetch Google public keys");
  }
  const data = await response.json();
  const maxAgeMatch = (response.headers.get("cache-control") || "").match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600_000;
  cachedKeys = Array.isArray(data.keys) ? data.keys : [];
  cacheExpiresAt = Date.now() + Math.min(ttlMs, 6 * 3600_000);
  return cachedKeys;
}

/**
 * Verifies a Google OIDC ID token's RS256 signature, issuer, audience, expiry, and email_verified claim.
 * Never trusts frontend-decoded profile claims.
 */
export async function verifyGoogleIdToken(idToken) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    const error = new Error("Google Sign-In is not configured");
    error.statusCode = 503;
    throw error;
  }
  if (typeof idToken !== "string" || !idToken.trim()) {
    const error = new Error("Google ID token is required");
    error.statusCode = 400;
    throw error;
  }

  if (customVerifier) {
    return customVerifier(idToken, clientId);
  }

  const parts = idToken.split(".");
  if (parts.length !== 3) {
    const error = new Error("Invalid Google ID token format");
    error.statusCode = 401;
    throw error;
  }

  let header;
  let payload;
  try {
    header = JSON.parse(decodeBase64Url(parts[0]).toString("utf8"));
    payload = JSON.parse(decodeBase64Url(parts[1]).toString("utf8"));
  } catch {
    const error = new Error("Invalid Google ID token encoding");
    error.statusCode = 401;
    throw error;
  }

  if (header?.alg !== "RS256" || !header?.kid) {
    const error = new Error("Unsupported Google ID token algorithm");
    error.statusCode = 401;
    throw error;
  }

  let keys = await fetchGoogleJwks();
  let jwk = keys.find((k) => k.kid === header.kid);
  // Single forced JWKS refresh to handle Google signing key rotation smoothly.
  if (!jwk) {
    keys = await fetchGoogleJwks({ forceRefresh: true });
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) {
    const error = new Error("Google signing key not found");
    error.statusCode = 401;
    throw error;
  }

  const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  const signatureOk = verifier.verify(publicKey, decodeBase64Url(parts[2]));
  if (!signatureOk) {
    const error = new Error("Invalid Google ID token signature");
    error.statusCode = 401;
    throw error;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!ALLOWED_ISSUERS.has(payload.iss)) {
    const error = new Error("Invalid Google token issuer");
    error.statusCode = 401;
    throw error;
  }
  if (payload.aud !== clientId) {
    const error = new Error("Invalid Google token audience");
    error.statusCode = 401;
    throw error;
  }
  if (payload.azp !== undefined && payload.azp !== clientId) {
    const error = new Error("Invalid Google token authorized party");
    error.statusCode = 401;
    throw error;
  }
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    const error = new Error("Google ID token has expired");
    error.statusCode = 401;
    throw error;
  }
  if (payload.nbf !== undefined && payload.nbf > nowSec + 60) {
    const error = new Error("Google ID token is not yet valid");
    error.statusCode = 401;
    throw error;
  }
  if (!payload.sub || typeof payload.sub !== "string") {
    const error = new Error("Google ID token missing subject identifier");
    error.statusCode = 401;
    throw error;
  }
  if (payload.email_verified !== true || typeof payload.email !== "string") {
    const error = new Error("Google account email must be verified");
    error.statusCode = 401;
    throw error;
  }

  return {
    sub: payload.sub,
    email: payload.email.toLowerCase().trim(),
    name: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim().slice(0, 80) : payload.email.split("@")[0].slice(0, 80),
    emailVerified: true
  };
}
