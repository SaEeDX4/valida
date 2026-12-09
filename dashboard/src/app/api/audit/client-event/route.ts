import { handle, json, mutationPrincipal } from "@/server/http";
import { HttpError } from "@/server/auth/guard";
import { appendAudit } from "@/server/audit";
import { getDb } from "@/server/db";

/**
 * Audited reads initiated from pages (payslip view, employee view, CSV
 * export). Only these three actions may be client-originated, and each is
 * scope-checked server-side: a blocked view writes NO audit entry.
 */
const ALLOWED = new Set(["PAYSLIP_VIEWED", "EMPLOYEE_VIEWED", "BANK_EXPORT"]);

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const body = (await req.json()) as { action: string; detail: string; entityId?: string };
    if (!ALLOWED.has(body.action)) throw new HttpError(400, "This action cannot be client-originated.");
    const db = await getDb();
    if (body.action === "PAYSLIP_VIEWED") {
      // entityId is the payslip id PSL-<period>-<employeeId> or the page id.
      const empId = body.entityId?.split("-").pop() ?? "";
      if (p.role === "employee" && empId !== p.employeeId) throw new HttpError(403, "Blocked view is not audited.");
    }
    if (body.action === "EMPLOYEE_VIEWED" && body.entityId) {
      if (p.role === "employee" && body.entityId !== p.employeeId) throw new HttpError(403, "Blocked view is not audited.");
      if (p.role === "manager") {
        const me = await db.collection("employees").findOne({ _id: p.employeeId as never });
        const target = await db.collection("employees").findOne({ _id: body.entityId as never });
        if (!me || !target || me.department !== target.department) throw new HttpError(403, "Blocked view is not audited.");
      }
    }
    if (body.action === "BANK_EXPORT" && p.role === "employee") throw new HttpError(403, "Blocked view is not audited.");
    await appendAudit({ actorUserId: p.userId, actorLabel: p.displayName, action: body.action, entityId: body.entityId, detail: body.detail, ip: p.session.ip }, db);
    return json({ ok: true });
  });
}
