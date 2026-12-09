/**
 * Employees repository (PRODUCTION-SPEC §3.2). IBAN and personal code are
 * envelope-encrypted at rest; money (rates/salary) is Decimal128.
 * The client-facing Employee shape is assembled here — nowhere else.
 */

import type { Db } from "mongodb";
import { getDb } from "../db";
import { dec, num } from "../money";
import { decryptField, encryptField } from "../fieldcrypto";
import type { Employee } from "@/lib/store";

export interface EmployeeDoc extends Omit<Employee, "iban" | "hourlyRate" | "monthlySalary"> {
  _id: string;
  hourlyRate?: ReturnType<typeof dec>;
  monthlySalary?: ReturnType<typeof dec>;
  ibanEnc: string;
  personalCodeEnc: string | null;
  leaveEntitlementDays: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export function employeeToClient(doc: EmployeeDoc, opts: { revealIban: boolean }): Employee {
  return {
    id: doc._id,
    firstName: doc.firstName,
    lastName: doc.lastName,
    title: doc.title,
    department: doc.department,
    email: doc.email,
    contractType: doc.contractType,
    startDate: doc.startDate,
    payType: doc.payType,
    hourlyRate: doc.hourlyRate !== undefined ? num(doc.hourlyRate) : undefined,
    hoursPerWeek: doc.hoursPerWeek,
    monthlySalary: doc.monthlySalary !== undefined ? num(doc.monthlySalary) : undefined,
    iban: opts.revealIban ? decryptField(doc.ibanEnc) : "",
    npdRequested: doc.npdRequested,
    pillarII: doc.pillarII,
    status: doc.status,
    taxResidency: doc.taxResidency,
    workCountry: doc.workCountry,
  };
}

export function employeeToDoc(emp: Employee, createdBy: string, existing?: EmployeeDoc): EmployeeDoc {
  const now = new Date();
  return {
    _id: emp.id,
    id: emp.id,
    firstName: emp.firstName,
    lastName: emp.lastName,
    title: emp.title,
    department: emp.department,
    email: emp.email,
    contractType: emp.contractType,
    startDate: emp.startDate,
    payType: emp.payType,
    hourlyRate: emp.hourlyRate !== undefined ? dec(emp.hourlyRate) : undefined,
    hoursPerWeek: emp.hoursPerWeek,
    monthlySalary: emp.monthlySalary !== undefined ? dec(emp.monthlySalary) : undefined,
    ibanEnc: encryptField(emp.iban),
    personalCodeEnc: existing?.personalCodeEnc ?? null,
    npdRequested: emp.npdRequested,
    pillarII: emp.pillarII,
    status: emp.status,
    taxResidency: emp.taxResidency,
    workCountry: emp.workCountry,
    leaveEntitlementDays: existing?.leaveEntitlementDays ?? 20,
    createdBy: existing?.createdBy ?? createdBy,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    deletedAt: null,
  };
}

export async function listEmployeeDocs(db?: Db): Promise<EmployeeDoc[]> {
  const database = db ?? (await getDb());
  return (await database.collection("employees").find({ deletedAt: null }).sort({ lastName: 1 }).toArray()) as unknown as EmployeeDoc[];
}

export async function getEmployeeDoc(id: string, db?: Db): Promise<EmployeeDoc | null> {
  const database = db ?? (await getDb());
  return (await database.collection("employees").findOne({ _id: id as never, deletedAt: null })) as unknown as EmployeeDoc | null;
}

export async function nextEmployeeId(db?: Db): Promise<string> {
  const docs = await listEmployeeDocs(db);
  const max = docs.reduce((m, d) => {
    const n = Number(d._id.replace("EMP", ""));
    return Number.isFinite(n) ? Math.max(m, n) : m;
  }, 0);
  return `EMP${String(max + 1).padStart(3, "0")}`;
}
