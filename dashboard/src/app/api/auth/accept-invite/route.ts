import { handle, json, clientIp, userAgent } from "@/server/http";
import { acceptInvite } from "@/server/auth/service";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const body = (await req.json()) as { token?: string; password?: string };
    if (!body.token || !body.password) return Response.json({ error: "This invitation is invalid, expired or already used." }, { status: 400 });
    const result = await acceptInvite(body.token, body.password, { ip: clientIp(req), userAgent: userAgent(req) });
    return json(
      { ok: true, userId: result.userId, totpSecret: result.totpSecret, totpAuthUrl: result.totpAuthUrl, recoveryCodes: result.recoveryCodes },
      200,
      result.sessionToken,
    );
  });
}
