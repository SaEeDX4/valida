import { handle, json, fullPrincipal, mutationPrincipal } from "@/server/http";
import { getDb } from "@/server/db";
import { HttpError, requireCapability } from "@/server/auth/guard";
import { employeeToClient, employeeToDoc, getEmployeeDoc } from "@/server/repo/employees";
import { appendAudit } from "@/server/audit";
import type { Employee } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Direct record access. An employee asking for someone else's record gets
 * a 403 and — per the Phase-2 guarantee — NO audit entry is written for
 * the blocked view. Successful authorised views are audited.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    const { id } = await params;
    if (p.role === "employee") {
      if (p.employeeId !== id) throw new HttpError(403, "You can only view your own record.");
    } else {
      requireCapability(p, "employees_view");
    }
    const doc = await getEmployeeDoc(id);
    if (!doc) throw new HttpError(404, "Employee not found.");
    if (p.role === "manager") {
      const me = await getEmployeeDoc(p.employeeId ?? "");
      if (!me || me.department !== doc.department) throw new HttpError(403, "Outside your department scope.");
    }
    const reveal = p.role === "super_admin" || p.role === "finance" || p.employeeId === id;
    await appendAudit({ actorUserId: p.userId, actorLabel: p.displayName, action: "EMPLOYEE_VIEWED", entityType: "employee", entityId: id, detail: `Employee record ${doc._id} (${doc.firstName} ${doc.lastName}) viewed.`, ip: p.session.ip });
    return json({ employee: employeeToClient(doc, { revealIban: reveal }) });
  });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    requireCapability(p, "employees_edit");
    const { id } = await params;
    const existing = await getEmployeeDoc(id);
    if (!existing) throw new HttpError(404, "Employee not found.");
    const patch = (await req.json()) as Partial<Employee>;
    const current = employeeToClient(existing, { revealIban: true });
    const merged: Employee = { ...current, ...patch, id };
    if (!patch.iban) merged.iban = current.iban;
    const db = await getDb();
    await db.collection("employees").replaceOne({ _id: id as never }, employeeToDoc(merged, p.userId, existing));
    await appendAudit({ actorUserId: p.userId, actorLabel: p.displayName, action: "EMPLOYEE_UPDATED", entityType: "employee", entityId: id, detail: `Employee record ${id} (${merged.firstName} ${merged.lastName}) updated by ${p.displayName}.`, ip: p.session.ip });
    return json({ employee: merged });
  });
}
