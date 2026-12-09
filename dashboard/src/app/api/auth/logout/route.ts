import { handle } from "@/server/http";
import { pendingPrincipal } from "@/server/http";
import { revokeSession } from "@/server/auth/sessions";
import { appendAudit } from "@/server/audit";
import { clearCookieHeader } from "@/server/auth/guard";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await pendingPrincipal(req);
    await revokeSession(p.session.tokenHash);
    await appendAudit({ actorUserId: p.userId, actorLabel: p.displayName, action: "SESSION_REVOKED", entityType: "session", entityId: p.session.tokenHash.slice(0, 8), detail: `${p.displayName} signed out.`, ip: p.session.ip });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", "Set-Cookie": clearCookieHeader() },
    });
  });
}
