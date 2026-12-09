import { handle, json, mutationPrincipal } from "@/server/http";
import { getDb } from "@/server/db";
import { revokeSession } from "@/server/auth/sessions";
import { appendAudit } from "@/server/audit";
import { HttpError } from "@/server/auth/guard";
import { can } from "@/server/auth/roles";

export const dynamic = "force-dynamic";

/** Revoke a session — your own, or any user's for a Super Admin. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const { id } = await params;
    const db = await getDb();
    const target = await db.collection("sessions").findOne({ tokenHash: id });
    if (!target) throw new HttpError(404, "Session not found.");
    if (target.userId !== p.userId && !can(p.role, "users_admin")) {
      throw new HttpError(403, "You can only revoke your own sessions.");
    }
    await revokeSession(id);
    await appendAudit({ actorUserId: p.userId, actorLabel: p.displayName, action: "SESSION_REVOKED", entityType: "session", entityId: id.slice(0, 8), detail: `Session revoked (${target.deviceLabel}, ${target.ip}) by ${p.displayName}.`, ip: p.session.ip });
    return json({ ok: true });
  });
}
