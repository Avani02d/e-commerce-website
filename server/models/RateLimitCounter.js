import mongoose from "mongoose";

const rateLimitCounterSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, maxlength: 200 },
    count: { type: Number, required: true, default: 1, min: 0 },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: false, versionKey: false }
);

// Automatically delete expired rate-limit windows via MongoDB TTL monitor.
rateLimitCounterSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.RateLimitCounter || mongoose.model("RateLimitCounter", rateLimitCounterSchema);
