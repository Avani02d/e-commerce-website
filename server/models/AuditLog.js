import mongoose from "mongoose";

/** Who did what in the admin area. Written by the server only; no route edits or deletes entries. */
const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    actorEmail: { type: String, default: "" },
    action: { type: String, required: true, trim: true, maxlength: 60 },
    entityType: { type: String, required: true, enum: ["product", "inventory", "order", "coupon", "review", "customer", "notification", "report"] },
    entityId: { type: String, default: "" },
    summary: { type: String, required: true, trim: true, maxlength: 300 },
    changes: { type: mongoose.Schema.Types.Mixed, default: undefined },
    ip: { type: String, default: "" }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ entityType: 1, createdAt: -1 });

export default mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
