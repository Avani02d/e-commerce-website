import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getAllowedOrigins } from "./config/env.js";
import { handleRazorpayWebhook } from "./controllers/paymentController.js";
import adminRoutes from "./routes/adminRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";
import maintenanceRoutes from "./routes/maintenanceRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import recommendationRoutes from "./routes/recommendationRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import couponRoutes from "./routes/couponRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import { getImageStorageMode, LOCAL_UPLOAD_DIR } from "./services/imageStorageService.js";
import { databaseRequired } from "./middleware/databaseMiddleware.js";
import { errorHandler, notFound } from "./middleware/errorMiddleware.js";
import { MongoRateLimitStore } from "./middleware/mongoRateLimitStore.js";
import { sanitizeRequest } from "./middleware/sanitizeMiddleware.js";

export function createApp({ rateLimitOverrides = {}, serveClientDist = false, rateLimitPrefix = "shopwise" } = {}) {
  const app = express();
  const allowedOrigins = getAllowedOrigins();
  const isVercel = process.env.VERCEL === "1";

  // Vercel, Render, and other single-hop reverse proxies forward the client IP.
  // Trusting the first proxy keeps rate limiting accurate without trusting
  // arbitrary client-supplied forwarding chains.
  app.set("trust proxy", 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          "default-src": ["'self'"],
          "script-src": ["'self'", "https://checkout.razorpay.com", "https://accounts.google.com"],
          "frame-src": ["'self'", "https://api.razorpay.com", "https://checkout.razorpay.com", "https://accounts.google.com"],
          "connect-src": ["'self'", "https://api.razorpay.com", "https://lumberjack.razorpay.com", "https://accounts.google.com"],
          "img-src": ["'self'", "data:", "https:"],
          "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          "font-src": ["'self'", "https://fonts.gstatic.com"],
          "object-src": ["'none'"],
          "base-uri": ["'self'"],
          "form-action": ["'self'", "https://api.razorpay.com"]
        }
      }
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/$/, "");
        if (allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        if (
          serveClientDist &&
          process.env.NODE_ENV !== "production" &&
          /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(normalized)
        ) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Image-Alt", "X-Image-Primary"]
    })
  );

  const windowMs = 15 * 60 * 1000;
  const makeLimiter = (scope, defaultLimit, message, options = {}) =>
    rateLimit({
      windowMs,
      limit: rateLimitOverrides[scope] ?? defaultLimit,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      store: new MongoRateLimitStore({ prefix: `${rateLimitPrefix}:${scope}`, windowMs }),
      ...(message ? { message: { message } } : {}),
      ...options
    });

  // Admin work makes many small requests (search, paging, stock counts), so it has a budget of its own.
  // The admin area has its own, wider limit. The same test decides both, so no path escapes every limit.
  const isAdminPath = (req) => /^\/api\/(coupons\/|orders\/|reviews\/)?admin(\/|\?|$)/i.test(req.originalUrl);
  const apiLimiter = makeLimiter("api", 300, undefined, { skip: isAdminPath });
  const adminLimiter = makeLimiter("admin", 1200, "Too many admin requests. Please wait a few minutes.", { skip: (req) => !isAdminPath(req) });
  // Each role change asks for a password, so guesses are limited like sign-in attempts.
  const roleLimiter = makeLimiter("roles", 20, "Too many role changes. Please try again later.");
  const authLimiter = makeLimiter("auth", 20, "Too many authentication attempts. Please try again later.");
  const paymentLimiter = makeLimiter("payments", 40, "Too many payment requests. Please try again later.");
  const webhookLimiter = makeLimiter("webhook", 120);
  const aiLimiter = makeLimiter("ai", 30, "Too many assistant requests. Please wait a moment and try again.");
  const orderLimiter = makeLimiter("orders", 20, "Too many order attempts. Please try again later.");
  const reviewLimiter = makeLimiter("reviews", 20, "Too many review requests. Please try again later.");
  const couponLimiter = makeLimiter("coupons", 40, "Too many coupon attempts. Please try again later.", { skip: isAdminPath });
  const uploadLimiter = makeLimiter("uploads", 120, "Too many upload attempts. Please try again later.");
  const passwordResetLimiter = makeLimiter("passwordReset", 10, "Too many password reset requests. Please try again later.");

  // Protected internal cron/maintenance endpoint (authenticated via timing-safe CRON_SECRET).
  app.use("/api/internal/maintenance", maintenanceRoutes);

  app.use("/api", apiLimiter);
  app.use("/api", adminLimiter);

  // Razorpay webhook MUST receive the raw unparsed JSON body for HMAC verification.
  app.post(
    "/api/payments/webhook",
    webhookLimiter,
    express.raw({ type: "application/json", limit: "256kb" }),
    databaseRequired,
    handleRazorpayWebhook
  );

  // Image uploads use express.raw() and magic-byte validation inside uploadRoutes.
  app.use("/api/uploads", uploadLimiter, uploadRoutes);

  app.use(express.json({ limit: "1mb" }));
  app.use(sanitizeRequest);

  app.use("/api/auth/login", authLimiter);
  app.use("/api/auth/register", authLimiter);
  app.use("/api/auth/google", authLimiter);
  app.use("/api/auth/forgot-password", passwordResetLimiter);
  app.use("/api/auth/reset-password", passwordResetLimiter);
  app.use("/api/auth", authRoutes);
  app.use("/api/cart", cartRoutes);
  app.use("/api/ai", aiLimiter, aiRoutes);
  app.use("/api/admin/analytics", analyticsRoutes);
  app.use("/api/admin/notifications", notificationRoutes);
  app.patch("/api/admin/customers/:id/role", roleLimiter);
  app.use("/api/admin", adminRoutes);
  app.post("/api/orders", orderLimiter);
  app.use("/api/orders", invoiceRoutes);
  app.use("/api/orders", orderRoutes);
  app.post("/api/products/:productId/reviews", reviewLimiter);
  app.use("/api/products", productRoutes);
  app.use("/api/reviews", reviewRoutes);
  app.use("/api/coupons", couponLimiter, couponRoutes);
  app.use("/api/recommendations", recommendationRoutes);
  app.use("/api/payments", paymentLimiter, paymentRoutes);

  // Serve locally uploaded product images ONLY outside production when IMAGE_STORAGE_MODE=local.
  let imageMode = "disabled";
  try {
    imageMode = getImageStorageMode();
  } catch {
    imageMode = "disabled";
  }
  if (imageMode === "local" && process.env.NODE_ENV !== "production") {
    app.use(
      "/uploads/products",
      express.static(LOCAL_UPLOAD_DIR, {
        dotfiles: "deny",
        fallthrough: false,
        setHeaders(res) {
          res.setHeader("X-Content-Type-Options", "nosniff");
          res.setHeader("Cache-Control", "public, max-age=86400");
        }
      })
    );
  }

  app.get("/api/health", (_req, res) => {
    const databaseConnected = mongoose.connection.readyState === 1;
    const databaseConfigured = Boolean(process.env.MONGO_URI);
    const healthy = !databaseConfigured || databaseConnected;
    res.status(healthy ? 200 : 503).json({
      ok: healthy,
      service: "ecommerce-api",
      runtime: isVercel ? "vercel-serverless" : "node-server",
      uptime: Math.round(process.uptime()),
      database: databaseConnected ? "connected" : databaseConfigured ? "unavailable" : "not-configured"
    });
  });

  // On Vercel, static assets (client/dist) are served by the Edge CDN via vercel.json.
  if (!isVercel && (process.env.NODE_ENV === "production" || serveClientDist)) {
    const rootDir = path.dirname(fileURLToPath(import.meta.url));
    const distDir = path.resolve(rootDir, "../client/dist");
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(distDir, "index.html")));
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
