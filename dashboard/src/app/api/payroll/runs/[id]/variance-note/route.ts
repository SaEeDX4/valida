import { handle, json, mutationPrincipal } from "@/server/http";
import { setVarianceNote } from "@/server/repo/payroll";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const { id } = await params;
    const body = (await req.json()) as { employeeId: string; note: string };
    const run = await setVarianceNote(p, id, body.employeeId, body.note);
    return json({ run });
  });
}
