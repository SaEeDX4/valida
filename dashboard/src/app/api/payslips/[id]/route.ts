import { handle, json, fullPrincipal } from "@/server/http";
import { getDb } from "@/server/db";
import { HttpError } from "@/server/auth/guard";
import { appendAudit } from "@/server/audit";
import { num } from "@/server/money";

export const dynamic = "force-dynamic";

/** A payslip view is an audit event. A blocked view (employee asking for
 *  someone else's payslip) is a 403 and writes NO audit entry. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    const { id } = await params;
    const db = await getDb();
    const doc = await db.collection("payslips").findOne({ _id: id as never });
    if (!doc) throw new HttpError(404, "Payslip not found.");
    if (p.role === "employee" && doc.employeeId !== p.employeeId) {
      throw new HttpError(403, "You can only view your own payslips.");
    }
    await db.collection("payslips").updateOne({ _id: id as never }, { $inc: { viewCount: 1 } });
    await appendAudit({ actorUserId: p.userId, actorLabel: p.displayName, action: "PAYSLIP_VIEWED", entityType: "payslip", entityId: id, detail: `Payslip ${id} viewed by ${p.displayName}.`, ip: p.session.ip }, db);
    const document = { ...(doc.document as Record<string, unknown>) };
    const result = { ...(document.result as Record<string, unknown>) };
    for (const k of Object.keys(result)) if (result[k] && typeof result[k] === "object") result[k] = num(result[k] as never);
    document.result = result;
    return json({ payslip: { id, runId: doc.runId, employeeId: doc.employeeId, period: doc.period, issuedAt: (doc.issuedAt as Date).toISOString(), document } });
  });
}
