import { handle, json, pendingPrincipal, getUserDoc } from "@/server/http";
import { confirmEnrolment, getEnrolmentSecret, type UserDoc } from "@/server/auth/service";
import { HttpError } from "@/server/auth/guard";

export const dynamic = "force-dynamic";

/** GET: the pending enrolment secret (shown once to the enrolling user,
 *  over their own MFA-pending session). POST: confirm with a first code. */
export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await pendingPrincipal(req, false);
    const user = (await getUserDoc(p.userId)) as unknown as UserDoc | null;
    if (!user) throw new HttpError(401, "Not signed in.");
    if (user.totp?.confirmedAt) return json({ enrolled: true });
    const { secret, authUrl } = await getEnrolmentSecret(user);
    return json({ enrolled: false, secret, authUrl });
  });
}

export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await pendingPrincipal(req);
    const user = (await getUserDoc(p.userId)) as unknown as UserDoc | null;
    if (!user) throw new HttpError(401, "Not signed in.");
    const body = (await req.json()) as { code?: string };
    const result = await confirmEnrolment(user, p.session, body.code ?? "");
    return json({ ok: true }, 200, result.token);
  });
}
