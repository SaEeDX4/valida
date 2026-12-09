import { handle, json, fullPrincipal } from "@/server/http";
import { HttpError } from "@/server/auth/guard";
import { getRun } from "@/server/repo/payroll";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    const { id } = await params;
    const run = await getRun(id);
    if (!run) throw new HttpError(404, "Run not found.");
    if (p.role === "employee") {
      const scoped = { ...run, lines: run.lines.filter((l) => l.employeeId === p.employeeId) };
      if (scoped.lines.length === 0 || (run.status !== "approved" && run.status !== "locked")) throw new HttpError(403, "Not available.");
      return json({ run: scoped });
    }
    if (p.role === "manager") return json({ run });
    return json({ run });
  });
}
