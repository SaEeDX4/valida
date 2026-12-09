import { handle, json, mutationPrincipal } from "@/server/http";
import { decideLeaveRequest } from "@/server/repo/misc";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const { id } = await params;
    const body = (await req.json()) as { decision: "approved" | "rejected" };
    const request = await decideLeaveRequest(p, id, body.decision);
    return json({ request });
  });
}
