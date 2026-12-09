import { handle, json, mutationPrincipal } from "@/server/http";
import { HttpError, requireCapability } from "@/server/auth/guard";
import { buildRunLines, figuresHashOf, getRun, writeRun } from "@/server/repo/payroll";
import { employeeToClient, listEmployeeDocs } from "@/server/repo/employees";
import { appendAudit } from "@/server/audit";
import { getDb } from "@/server/db";

export const dynamic = "force-dynamic";

/** Recalculate a draft run from current contracts (server-side engine)
 *  and re-record the figures hash (§5.3). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    requireCapability(p, "payroll_write");
    const { id } = await params;
    const db = await getDb();
    const run = await getRun(id, db);
    if (!run) throw new HttpError(404, "Run not found.");
    if (run.status !== "calculated") throw new HttpError(409, "Only a run in the Prepare step can be recalculated.");
    const employees = (await listEmployeeDocs(db)).map((d) => employeeToClient(d, { revealIban: true }));
    run.lines = buildRunLines(run.period, employees);
    run.figuresHash = figuresHashOf(run.lines, run.period);
    await writeRun(db, run);
    await appendAudit({ actorUserId: p.userId, actorLabel: p.displayName, action: "PAYROLL_RUN_CALCULATED", entityType: "payroll_run", entityId: id, detail: `${id} recalculated from current contracts by ${p.displayName}.`, ip: p.session.ip }, db);
    return json({ run });
  });
}
