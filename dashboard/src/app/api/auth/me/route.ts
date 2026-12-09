import { handle, json, pendingPrincipal } from "@/server/http";
import { roleToLabel } from "@/server/auth/roles";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await pendingPrincipal(req, false);
    return json({
      user: { id: p.userId, name: p.displayName, role: roleToLabel(p.role), title: p.title, employeeId: p.employeeId ?? undefined },
      mfaVerified: Boolean(p.session.mfaVerifiedAt),
      mfaPending: !p.session.mfaVerifiedAt,
    });
  });
}
