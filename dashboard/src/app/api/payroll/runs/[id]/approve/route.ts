import { handle, json, mutationPrincipal } from "@/server/http";
import { approveRun } from "@/server/repo/payroll";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const { id } = await params;
    const run = await approveRun(p, id);
    return json({ run });
  });
}
