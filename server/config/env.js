import { getEmailMode } from "../services/emailService.js";
import { getImageStorageMode } from "../services/imageStorageService.js";

const ALLOWED_PAYMENT_MODES = new Set(["disabled", "mock", "test", "live"]);

export function getPaymentMode() {
  const raw = (process.env.PAYMENT_MODE || "disabled").trim().toLowerCase();
  if (!ALLOWED_PAYMENT_MODES.has(raw)) {
    throw new Error(`Unsupported PAYMENT_MODE "${raw}". Use "disabled", "mock", "test", or "live".`);
  }
  if (raw === "mock" && process.env.NODE_ENV === "production") {
    throw new Error('PAYMENT_MODE="mock" is not permitted when NODE_ENV="production".');
  }
  if (raw === "test" && process.env.RAZORPAY_KEY_ID?.startsWith("rzp_live_")) {
    throw new Error('PAYMENT_MODE="test" rejects live Razorpay keys (rzp_live_*). Use rzp_test_* credentials only.');
  }
  if (
    raw === "live" &&
    process.env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") &&
    process.env.ALLOW_LIVE_PAYMENTS !== "true"
  ) {
    throw new Error('Live Razorpay keys (rzp_live_*) are blocked unless ALLOW_LIVE_PAYMENTS="true".');
  }
  return raw;
}

export function getAllowedOrigins() {
  const configured = process.env.CLIENT_URL;
  if (!configured) {
    return process.env.NODE_ENV === "production" ? [] : ["http://localhost:5173", "http://127.0.0.1:5173"];
  }
  return configured
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);
}

export function validateEnv() {
  const isProd = process.env.NODE_ENV === "production";
  const warnings = [];
  const errors = [];

  const portRaw = process.env.PORT || "5000";
  const port = Number(portRaw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push(`Invalid PORT "${portRaw}". Must be an integer between 1 and 65535.`);
  }

  let paymentMode = "disabled";
  try {
    paymentMode = getPaymentMode();
  } catch (error) {
    errors.push(error.message);
  }

  if (!process.env.JWT_SECRET) {
    if (isProd) {
      errors.push("JWT_SECRET is required in production.");
    } else {
      warnings.push("JWT_SECRET is not set; authentication endpoints will fail until configured.");
    }
  } else if (isProd && process.env.JWT_SECRET.length < 32) {
    warnings.push("JWT_SECRET is shorter than 32 characters; use a longer random secret in production.");
  }

  if (!process.env.MONGO_URI) {
    warnings.push("MONGO_URI is not set; database-backed routes will return HTTP 503.");
  }

  if (isProd && !process.env.CLIENT_URL) {
    warnings.push("CLIENT_URL is not set; cross-origin browser requests will be blocked.");
  }

  if (paymentMode === "disabled") {
    warnings.push("PAYMENT_MODE=disabled; online payment endpoints will return HTTP 503.");
  }

  if ((paymentMode === "live" || paymentMode === "test") && (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)) {
    warnings.push(`Razorpay credentials are not set for PAYMENT_MODE=${paymentMode}; online payment endpoints will return HTTP 503.`);
  }

  if ((paymentMode === "live" || paymentMode === "test") && process.env.RAZORPAY_KEY_ID && !process.env.RAZORPAY_WEBHOOK_SECRET) {
    warnings.push("RAZORPAY_WEBHOOK_SECRET is not set; webhook endpoint will return HTTP 503.");
  }

  if (!process.env.OPENAI_API_KEY) {
    warnings.push("OPENAI_API_KEY is not set; AI assistant will run in catalog-aware demo mode.");
  }

  try {
    const emailMode = getEmailMode();
    if (emailMode === "disabled") {
      warnings.push("EMAIL_MODE=disabled; email notifications and password reset emails are disabled.");
    } else if (emailMode === "live" && (!process.env.EMAIL_API_KEY || !process.env.EMAIL_FROM)) {
      warnings.push("EMAIL_MODE=live but EMAIL_API_KEY or EMAIL_FROM is missing; deliveries will fail safely into the outbox.");
    }
  } catch (error) {
    errors.push(error.message);
  }

  try {
    const imageMode = getImageStorageMode();
    if (imageMode === "disabled") {
      warnings.push("IMAGE_STORAGE_MODE=disabled; admin image uploads will return HTTP 503.");
    } else if (
      imageMode === "cloudinary" &&
      (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET)
    ) {
      warnings.push("IMAGE_STORAGE_MODE=cloudinary but Cloudinary credentials are incomplete.");
    }
  } catch (error) {
    errors.push(error.message);
  }

  if (process.env.ORDER_RESERVATION_MINUTES !== undefined && process.env.ORDER_RESERVATION_MINUTES !== "") {
    const mins = Number(process.env.ORDER_RESERVATION_MINUTES);
    if (!Number.isFinite(mins) || mins < 1 || mins > 1440) {
      warnings.push(`ORDER_RESERVATION_MINUTES "${process.env.ORDER_RESERVATION_MINUTES}" is out of range (1-1440); defaulting to 30.`);
    }
  }

  if (process.env.VERCEL === "1" && !process.env.CRON_SECRET) {
    warnings.push("CRON_SECRET is not set; /api/internal/maintenance/sweep will return HTTP 503.");
  }

  if (errors.length) {
    throw new Error(`Environment validation failed:\n- ${errors.join("\n- ")}`);
  }

  for (const warning of warnings) {
    console.warn(`[env] ${warning}`);
  }

  return { port, paymentMode, allowedOrigins: getAllowedOrigins() };
}
