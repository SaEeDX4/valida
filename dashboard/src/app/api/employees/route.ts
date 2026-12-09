import { handle, json, fullPrincipal, mutationPrincipal } from "@/server/http";
import { getDb } from "@/server/db";
import { HttpError, requireCapability } from "@/server/auth/guard";
import { employeeToClient, employeeToDoc, listEmployeeDocs, nextEmployeeId, type EmployeeDoc } from "@/server/repo/employees";
import { appendAudit } from "@/server/audit";
import type { Employee } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    requireCapability(p, "employees_view");
    const docs = await listEmployeeDocs();
    const reveal = p.role === "super_admin" || p.role === "finance";
    const scoped = p.role === "manager" ? docs.filter((d) => d.department === docs.find((x) => x._id === p.employeeId)?.department) : docs;
    return json({ employees: scoped.map((d) => employeeToClient(d, { revealIban: reveal })) });
  });
}

export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    requireCapability(p, "employees_edit");
    const body = (await req.json()) as Partial<Employee>;
    if (!body.firstName || !body.lastName || !body.email) throw new HttpError(400, "First name, last name and email are required.");
    const db = await getDb();
    const id = await nextEmployeeId(db);
    const emp: Employee = {
      id,
      firstName: body.firstName, lastName: body.lastName,
      title: body.title ?? "", department: body.department ?? "", email: body.email,
      contractType: body.contractType ?? "indefinite", startDate: body.startDate ?? new Date().toISOString().slice(0, 10),
      payType: body.payType ?? "monthly", hourlyRate: body.hourlyRate, hoursPerWeek: body.hoursPerWeek,
      monthlySalary: body.monthlySalary, iban: body.iban ?? "", npdRequested: body.npdRequested ?? false,
      pillarII: body.pillarII ?? false, status: body.status ?? "active",
      taxResidency: body.taxResidency ?? "Lithuania", workCountry: body.workCountry ?? "Lithuania",
    };
    await db.collection<EmployeeDoc>("employees").insertOne(employeeToDoc(emp, p.userId));
    await appendAudit({ actorUserId: p.userId, actorLabel: p.displayName, action: "EMPLOYEE_CREATED", entityType: "employee", entityId: id, detail: `${id} ${emp.firstName} ${emp.lastName} created — ${emp.title}.`, ip: p.session.ip });
    return json({ employee: emp }, 201);
  });
}
