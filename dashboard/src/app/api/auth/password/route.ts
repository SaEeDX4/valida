import { handle, json, mutationPrincipal, getUserDoc } from "@/server/http";
import { changePassword, type UserDoc } from "@/server/auth/service";
import { HttpError } from "@/server/auth/guard";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const user = (await getUserDoc(p.userId)) as unknown as UserDoc | null;
    if (!user) throw new HttpError(401, "Not signed in.");
    const body = (await req.json()) as { current?: string; next?: string; totpCode?: string };
    const result = await changePassword(user, p.session, body.current ?? "", body.next ?? "", body.totpCode ?? "");
    return json({ ok: true }, 200, result.token);
  });
}
