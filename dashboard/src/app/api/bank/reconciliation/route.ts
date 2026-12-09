import { handle, json, fullPrincipal } from "@/server/http";
import { requireCapability } from "@/server/auth/guard";
import { getDb } from "@/server/db";
import { listRuns, expectedPaymentsServer } from "@/server/repo/payroll";
import { listEmployeeDocs, employeeToClient } from "@/server/repo/employees";
import { runReconciliation } from "@/server/repo/bank";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    requireCapability(p, "bank_view");
    const db = await getDb();
    const runs = await listRuns(db);
    const employees = (await listEmployeeDocs(db)).map((d) => employeeToClient(d, { revealIban: true }));
    const expected = expectedPaymentsServer(runs, employees);
    const lines = await runReconciliation(db, expected, "manual");
    return json({
      lines: lines.map((l) => ({
        status: l.status, method: l.method, actualAmount: l.actualAmount,
        expected: l.expected, transactionId: l.tx?.id,
      })),
    });
  });
}
