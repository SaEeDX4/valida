import { handle, json, pendingPrincipal, getUserDoc } from "@/server/http";
import { verifyMfa, type UserDoc } from "@/server/auth/service";
import { HttpError } from "@/server/auth/guard";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await pendingPrincipal(req);
    const user = (await getUserDoc(p.userId)) as unknown as UserDoc | null;
    if (!user) throw new HttpError(401, "Not signed in.");
    if (!user.totp?.confirmedAt) throw new HttpError(400, "MFA enrolment has not been completed for this account.");
    const body = (await req.json()) as { code?: string };
    const result = await verifyMfa(user, p.session, body.code ?? "");
    return json({ ok: true, usedRecovery: result.usedRecovery }, 200, result.token);
  });
}
