import { handle, json, clientIp, userAgent } from "@/server/http";
import { login } from "@/server/auth/service";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const body = (await req.json()) as { email?: string; password?: string };
    if (!body.email || !body.password) return Response.json({ error: "Invalid credentials or code." }, { status: 401 });
    const result = await login(body.email, body.password, { ip: clientIp(req), userAgent: userAgent(req) });
    return json({ ok: true, mfaEnrolled: result.mfaEnrolled, userId: result.userId }, 200, result.sessionToken);
  });
}
