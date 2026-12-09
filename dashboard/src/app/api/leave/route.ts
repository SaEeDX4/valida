import { handle, json, fullPrincipal, mutationPrincipal } from "@/server/http";
import { createLeaveRequest, listLeave } from "@/server/repo/misc";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    const all = await listLeave();
    if (p.role === "employee") return json({ leaveRequests: all.filter((l) => l.employeeId === p.employeeId) });
    return json({ leaveRequests: all });
  });
}

export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const body = (await req.json()) as { employeeId: string; type: never; startDate: string; endDate: string; note?: string };
    const request = await createLeaveRequest(p, body);
    return json({ request }, 201);
  });
}
