import { handle, json, mutationPrincipal } from "@/server/http";
import { updateRunLine } from "@/server/repo/payroll";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const { id } = await params;
    const body = (await req.json()) as { employeeId: string; hoursWorked?: number; adjustment?: number; adjustmentReason?: string };
    const run = await updateRunLine(p, id, body.employeeId, body);
    return json({ run });
  });
}
