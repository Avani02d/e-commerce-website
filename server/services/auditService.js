import AuditLog from "../models/AuditLog.js";

/**
 * Records an administrator's action. The action has already happened by then, so a logging
 * failure is reported on the server but never turned into an error for the administrator.
 */
export async function recordAudit(req, { action, entityType, entityId = "", summary, changes }) {
  try {
    await AuditLog.create({
      actor: req.user.id,
      actorEmail: req.user.email || "",
      action,
      entityType,
      entityId: String(entityId || ""),
      summary: summary.slice(0, 300),
      changes,
      ip: req.ip || ""
    });
  } catch (error) {
    console.error(`[audit] ${action} could not be recorded:`, error.message);
  }
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** { price: { from: 10, to: 12 } } for the listed fields that differ. */
export function diffFields(before, after, fields) {
  const changes = {};
  for (const field of fields) {
    if (!same(before?.[field], after?.[field])) changes[field] = { from: before?.[field] ?? null, to: after?.[field] ?? null };
  }
  return Object.keys(changes).length ? changes : undefined;
}
