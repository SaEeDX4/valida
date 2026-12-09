import { handle, json, fullPrincipal, mutationPrincipal } from "@/server/http";
import { requireCapability } from "@/server/auth/guard";
import { createRun, listRuns } from "@/server/repo/payroll";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    if (p.role === "employee") {
      const runs = (await listRuns()).filter((r) => r.status === "approved" || r.status === "locked")
        .map((r) => ({ ...r, lines: r.lines.filter((l) => l.employeeId === p.employeeId) }))
        .filter((r) => r.lines.length > 0);
      return json({ runs });
    }
    requireCapability(p, "payroll_write");
    return json({ runs: await listRuns() });
  });
}

export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const body = (await req.json()) as { period?: string; offCycle?: boolean };
    const run = await createRun(p, body.period ?? "", { offCycle: body.offCycle });
    return json({ run }, 201);
  });
}
