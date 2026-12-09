import { handle, json, mutationPrincipal } from "@/server/http";
import { requireCapability } from "@/server/auth/guard";
import { revokeAllUserSessions } from "@/server/auth/sessions";
import { appendAudit } from "@/server/audit";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    requireCapability(p, "users_admin");
    const { id } = await params;
    await revokeAllUserSessions(id);
    await appendAudit({ actorUserId: p.userId, actorLabel: p.displayName, action: "SESSION_REVOKED", entityType: "user", entityId: id, detail: `All sessions revoked for user ${id} by ${p.displayName}.`, ip: p.session.ip });
    return json({ ok: true });
  });
}
