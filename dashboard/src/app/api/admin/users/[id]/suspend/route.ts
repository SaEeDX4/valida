import { handle, json, mutationPrincipal } from "@/server/http";
import { HttpError, requireCapability } from "@/server/auth/guard";
import { adminSetStatus } from "@/server/auth/service";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    requireCapability(p, "users_admin");
    const { id } = await params;
    const body = (await req.json().catch(() => ({}))) as { status?: string };
    const status = body.status ?? "suspended";
    if (status !== "active" && status !== "suspended" && status !== "disabled") throw new HttpError(400, "Invalid status.");
    if (id === p.userId && status !== "active") throw new HttpError(400, "You cannot suspend your own account.");
    await adminSetStatus(p, id, status);
    return json({ ok: true });
  });
}
