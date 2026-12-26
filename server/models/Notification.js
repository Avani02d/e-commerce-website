import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: [
        "welcome",
        "order_confirmation",
        "order_status",
        "order_cancelled",
        "payment_confirmed",
        "password_reset",
        "low_stock_alert"
      ]
    },
    recipient: { type: String, required: true, trim: true, lowercase: true },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    status: {
      type: String,
      enum: ["pending", "processing", "preview", "sent", "failed", "disabled"],
      default: "pending"
    },
    mode: {
      type: String,
      enum: ["disabled", "preview", "live"],
      default: "disabled"
    },
    attempts: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, default: 3, min: 1, max: 10 },
    idempotencyKey: { type: String, unique: true, sparse: true, trim: true },
    lastErrorCategory: { type: String, default: null },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    previewText: { type: String, default: "", select: false },
    previewHtml: { type: String, default: "", select: false },
    lastAttemptAt: { type: Date, default: null },
    sentAt: { type: Date, default: null }
  },
  { timestamps: true }
);

notificationSchema.index({ status: 1, attempts: 1, createdAt: 1 });
notificationSchema.index({ type: 1, createdAt: -1 });
notificationSchema.index({ createdAt: -1 });

export default mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
