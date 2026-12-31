import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import { recordAudit } from "../services/auditService.js";
import { getEmailMode } from "../services/emailService.js";
import { deliverNotification } from "../services/notificationService.js";

export async function listNotifications(req, res) {
  const page = Math.max(1, Number.parseInt(req.query?.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query?.limit, 10) || 20));
  const filter = {};
  if (typeof req.query?.status === "string" && ["pending", "processing", "preview", "sent", "failed", "disabled"].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (typeof req.query?.type === "string" && req.query.type.trim()) {
    filter.type = req.query.type.trim();
  }

  const [items, total, counts] = await Promise.all([
    Notification.find(filter)
      .select("type recipient subject status mode attempts maxAttempts lastErrorCategory lastAttemptAt sentAt createdAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
  ]);

  let emailMode = "disabled";
  try {
    emailMode = getEmailMode();
  } catch {
    emailMode = "invalid";
  }

  const byStatus = { pending: 0, processing: 0, preview: 0, sent: 0, failed: 0, disabled: 0 };
  for (const row of counts) {
    if (row._id in byStatus) byStatus[row._id] = row.count;
  }

  res.json({
    emailMode,
    summary: byStatus,
    items,
    page,
    limit,
    total,
    pages: Math.max(1, Math.ceil(total / limit))
  });
}

export async function getNotificationPreview(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid notification identifier" });
  }
  const item = await Notification.findById(req.params.id).select(
    "type recipient subject status mode attempts maxAttempts lastErrorCategory previewText previewHtml createdAt sentAt"
  );
  if (!item) return res.status(404).json({ message: "Notification not found" });

  res.json({
    id: item._id,
    type: item.type,
    recipient: item.recipient,
    subject: item.subject,
    status: item.status,
    mode: item.mode,
    attempts: item.attempts,
    maxAttempts: item.maxAttempts,
    lastErrorCategory: item.lastErrorCategory,
    previewText: item.previewText,
    previewHtml: item.type === "password_reset" ? "" : item.previewHtml,
    redacted: item.type === "password_reset",
    createdAt: item.createdAt,
    sentAt: item.sentAt
  });
}

export async function retryNotification(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid notification identifier" });
  }
  const existing = await Notification.findById(req.params.id);
  if (!existing) return res.status(404).json({ message: "Notification not found" });
  if (existing.type === "password_reset") {
    return res.status(409).json({ message: "Password reset notifications cannot be retried for security reasons." });
  }
  if (existing.status === "sent" || existing.status === "preview") {
    return res.status(409).json({ message: "Notification has already been delivered or previewed." });
  }
  if (existing.attempts >= existing.maxAttempts) {
    return res.status(409).json({ message: "Notification has reached the maximum retry limit." });
  }

  const updated = await deliverNotification(existing._id);
  await recordAudit(req, { action: "notification.retry", entityType: "notification", entityId: existing._id, summary: `Retried "${existing.subject}": ${updated.status}` });
  res.json({
    id: updated._id,
    type: updated.type,
    status: updated.status,
    mode: updated.mode,
    attempts: updated.attempts,
    maxAttempts: updated.maxAttempts,
    lastErrorCategory: updated.lastErrorCategory,
    lastAttemptAt: updated.lastAttemptAt,
    sentAt: updated.sentAt
  });
}
