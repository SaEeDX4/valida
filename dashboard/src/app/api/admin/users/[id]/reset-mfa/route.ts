import { handle, json, mutationPrincipal } from "@/server/http";
import { requireCapability } from "@/server/auth/guard";
import { adminResetMfa } from "@/server/auth/service";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    requireCapability(p, "users_admin");
    const { id } = await params;
    await adminResetMfa(p, id);
    return json({ ok: true });
  });
}
