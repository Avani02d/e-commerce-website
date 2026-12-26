import crypto from "node:crypto";
import express from "express";
import { databaseRequired } from "../middleware/databaseMiddleware.js";
import { processPendingNotifications } from "../services/notificationService.js";
import { releaseExpiredOrders } from "../services/reservationService.js";

const router = express.Router();

function timingSafeBearerMatch(authHeader, secret) {
  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) return false;
  const provided = authHeader.slice(7).trim();
  if (!provided || !secret) return false;
  const providedBuf = Buffer.from(provided, "utf8");
  const expectedBuf = Buffer.from(secret, "utf8");
  if (providedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

async function handleMaintenanceSweep(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) {
    return res.status(503).json({ message: "Maintenance endpoint is disabled (CRON_SECRET not configured)" });
  }
  if (!timingSafeBearerMatch(req.headers.authorization, secret)) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const [reservations, notifications] = await Promise.all([
    releaseExpiredOrders({ limit: 100 }),
    processPendingNotifications({ limit: 50 })
  ]);

  res.json({
    ok: true,
    releasedOrders: reservations.released,
    processedNotifications: notifications.processed,
    timestamp: new Date().toISOString()
  });
}

// Vercel Cron invokes GET with Authorization: Bearer <CRON_SECRET>.
router.get("/sweep", databaseRequired, handleMaintenanceSweep);
router.post("/sweep", databaseRequired, handleMaintenanceSweep);

export default router;
