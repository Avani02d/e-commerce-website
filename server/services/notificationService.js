import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import { renderEmailTemplate } from "../templates/email/index.js";
import { getEmailMode, sendEmail } from "./emailService.js";

function sanitizePayload(payload = {}) {
  const safe = {};
  for (const [key, value] of Object.entries(payload)) {
    const lower = key.toLowerCase();
    if (lower.includes("token") || lower.includes("password") || lower.includes("secret") || lower === "reseturl") {
      continue;
    }
    safe[key] = value;
  }
  return safe;
}

export async function deliverNotification(notificationId, { transientData = null } = {}) {
  if (!mongoose.isValidObjectId(notificationId)) return null;

  // Atomically claim the notification so overlapping workers cannot double-send.
  const record = await Notification.findOneAndUpdate(
    {
      _id: notificationId,
      status: { $in: ["pending", "failed"] },
      $expr: { $lt: ["$attempts", "$maxAttempts"] }
    },
    {
      $set: { status: "processing", lastAttemptAt: new Date() },
      $inc: { attempts: 1 }
    },
    { returnDocument: "after" }
  ).select("+previewText +previewHtml");
  if (!record) return Notification.findById(notificationId);

  let mode = "disabled";
  try {
    mode = getEmailMode();
  } catch {
    record.status = "failed";
    record.lastErrorCategory = "invalid_email_mode";
    await record.save();
    return record;
  }

  if (mode === "disabled") {
    record.status = "disabled";
    record.mode = "disabled";
    await record.save();
    return record;
  }

  const templateData = transientData ? { ...record.payload, ...transientData } : record.payload;
  const rendered = renderEmailTemplate(record.type, templateData);

  record.mode = mode;

  const result = await sendEmail({
    to: record.recipient,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html
  });

  record.status = result.status;
  record.lastErrorCategory = result.errorCategory;
  if (result.status === "sent") {
    record.sentAt = new Date();
  }
  await record.save();
  return record;
}

export async function enqueueNotification({ type, recipient, idempotencyKey, templateData = {}, redactPreview = false }) {
  if (mongoose.connection.readyState !== 1) return null;
  if (typeof recipient !== "string" || !recipient.includes("@")) return null;

  let mode = "disabled";
  try {
    mode = getEmailMode();
  } catch {
    mode = "disabled";
  }

  const safePayload = sanitizePayload(templateData);
  const previewData = redactPreview ? { ...safePayload, resetUrl: "[redacted reset link]" } : safePayload;
  const preview = renderEmailTemplate(type, previewData);

  let record;
  try {
    record = await Notification.create({
      type,
      recipient: recipient.toLowerCase().trim(),
      subject: preview.subject.slice(0, 200),
      status: mode === "disabled" ? "disabled" : "pending",
      mode,
      attempts: 0,
      maxAttempts: 3,
      ...(idempotencyKey ? { idempotencyKey } : {}),
      payload: safePayload,
      previewText: preview.text,
      previewHtml: preview.html
    });
  } catch (error) {
    if (error?.code === 11000 && idempotencyKey) {
      return Notification.findOne({ idempotencyKey });
    }
    throw error;
  }

  if (mode === "preview" || mode === "live") {
    await deliverNotification(record._id, { transientData: templateData });
    return Notification.findById(record._id);
  }
  return record;
}

export async function processPendingNotifications({ limit = 25 } = {}) {
  if (mongoose.connection.readyState !== 1) return { processed: 0 };
  let mode = "disabled";
  try {
    mode = getEmailMode();
  } catch {
    return { processed: 0 };
  }
  if (mode === "disabled") return { processed: 0 };

  // Recover stale "processing" entries abandoned by a crash/sleep > 5 minutes ago.
  const staleCutoff = new Date(Date.now() - 5 * 60 * 1000);
  await Notification.updateMany(
    { status: "processing", lastAttemptAt: { $lt: staleCutoff } },
    { $set: { status: "pending", lastErrorCategory: "stale_worker_recovered" } }
  );

  const pending = await Notification.find({
    status: "pending",
    $expr: { $lt: ["$attempts", "$maxAttempts"] }
  })
    .sort({ createdAt: 1 })
    .limit(limit)
    .select("_id type");

  let processed = 0;
  for (const item of pending) {
    // Password reset tokens are never persisted in the outbox; skip background resend of redacted resets.
    if (item.type === "password_reset") continue;
    await deliverNotification(item._id);
    processed += 1;
  }
  return { processed };
}
