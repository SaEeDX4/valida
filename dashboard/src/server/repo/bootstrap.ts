/**
 * Bootstrap assembly (PRODUCTION-SPEC §4.5 layer 3): the API client's
 * initial state, scoped to the authenticated principal server-side. An
 * employee's payload physically contains only their own record, their own
 * run lines and their own leave — the client cannot widen it.
 */

import type { Db } from "mongodb";
import { getDb } from "../db";
import type { Principal } from "../auth/guard";
import { roleToLabel } from "../auth/roles";
import type { AppUser, AuditEntry, BankView, Employee, Filing, PayrollRun } from "@/lib/store";
import type { LeaveRequest } from "@/lib/leave";
import type { BankSnapshot } from "@/lib/bank/types";
import { listEmployeeDocs, employeeToClient } from "./employees";
import { listRuns } from "./payroll";
import { listFilings, listLeave } from "./misc";
import { getBankSnapshot } from "./bank";
import type { UserDoc } from "../auth/service";

export interface BootstrapPayload {
  user: AppUser;
  employees: Employee[];
  runs: PayrollRun[];
  filings: Filing[];
  leaveRequests: LeaveRequest[];
  audit: AuditEntry[];
  bank: BankSnapshot;
  bankViews: BankView[];
  readNotificationIds: string[];
}

const EMPTY_BANK: BankSnapshot = {
  connection: { provider: "revolut", environment: "production", status: "not-connected", lastSyncAt: new Date(0).toISOString(), sourceLabel: "Not connected" },
  accounts: [],
  details: {},
  transactions: [],
  counterparties: [],
};

export async function buildBootstrap(p: Principal, db?: Db): Promise<BootstrapPayload> {
  const database = db ?? (await getDb());
  const userDoc = await database.collection<UserDoc>("users").findOne({ _id: p.userId });
  const appUser: AppUser = {
    id: p.userId,
    name: p.displayName,
    role: roleToLabel(p.role),
    title: p.title || "",
    employeeId: p.employeeId ?? undefined,
  };

  const empDocs = await listEmployeeDocs(database);
  const allRuns = await listRuns(database);
  const allLeave = await listLeave(database);
  const reveal = p.role === "super_admin" || p.role === "finance";

  let employees: Employee[];
  let runs: PayrollRun[];
  let filings: Filing[];
  let leaveRequests: LeaveRequest[];
  let audit: AuditEntry[] = [];
  let bank: BankSnapshot;

  if (p.role === "employee") {
    employees = empDocs.filter((d) => d._id === p.employeeId).map((d) => employeeToClient(d, { revealIban: true }));
    runs = allRuns
      .filter((r) => r.status === "approved" || r.status === "locked")
      .map((r) => ({ ...r, lines: r.lines.filter((l) => l.employeeId === p.employeeId) }))
      .filter((r) => r.lines.length > 0);
    filings = [];
    leaveRequests = allLeave.filter((l) => l.employeeId === p.employeeId);
    bank = EMPTY_BANK;
  } else if (p.role === "manager") {
    const myDoc = empDocs.find((d) => d._id === p.employeeId);
    const dept = myDoc?.department;
    const deptIds = new Set(empDocs.filter((d) => d.department === dept).map((d) => d._id));
    employees = empDocs.filter((d) => deptIds.has(d._id)).map((d) => employeeToClient(d, { revealIban: false }));
    runs = allRuns;
    filings = [];
    leaveRequests = allLeave.filter((l) => deptIds.has(l.employeeId) || l.employeeId === p.employeeId);
    bank = await getBankSnapshot(database);
  } else {
    employees = empDocs.map((d) => employeeToClient(d, { revealIban: reveal }));
    runs = allRuns;
    filings = await listFilings(database);
    leaveRequests = allLeave;
    const auditDocs = await database.collection("audit_log").find({}).sort({ seq: 1 }).limit(500).toArray();
    audit = auditDocs.map((a) => ({
      id: a.seq as number,
      ts: (a.at as Date).toISOString(),
      actor: a.actorLabel as string,
      action: a.action as string,
      detail: a.detail as string,
    }));
    bank = await getBankSnapshot(database);
  }

  return {
    user: appUser,
    employees,
    runs,
    filings,
    leaveRequests,
    audit,
    bank,
    bankViews: (userDoc?.bankViews ?? []) as BankView[],
    readNotificationIds: userDoc?.readNotificationIds ?? [],
  };
}
