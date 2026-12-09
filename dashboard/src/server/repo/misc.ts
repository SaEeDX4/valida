/** Leave + filing-status operations, server-side (PRODUCTION-SPEC §3.2). */

import type { Db } from "mongodb";
import { getDb } from "../db";
import { num } from "../money";
import { appendAudit } from "../audit";
import { HttpError, requireCapability, type Principal } from "../auth/guard";
import { canDecideLeave, decideLeave, type LeaveRequest, type LeaveType } from "@/lib/leave";
import type { Filing } from "@/lib/store";
import type { FilingStatus } from "@/lib/filings";
import { getEmployeeDoc } from "./employees";

export async function listLeave(db?: Db): Promise<LeaveRequest[]> {
  const database = db ?? (await getDb());
  const docs = await database.collection("leave_requests").find({}).sort({ requestedAt: 1 }).toArray();
  return docs.map(({ _id, ...rest }) => ({ id: _id as unknown as string, ...rest }) as unknown as LeaveRequest);
}

export async function createLeaveRequest(
  p: Principal,
  input: { employeeId: string; type: LeaveType; startDate: string; endDate: string; note?: string },
  db?: Db,
): Promise<LeaveRequest> {
  const database = db ?? (await getDb());
  // Employees may only request for themselves.
  if (p.role === "employee" && p.employeeId !== input.employeeId) {
    throw new HttpError(403, "You can only request leave for yourself.");
  }
  const emp = await getEmployeeDoc(input.employeeId, database);
  if (!emp) throw new HttpError(404, "Employee not found.");
  if (!input.startDate || !input.endDate || input.endDate < input.startDate) {
    throw new HttpError(400, "Choose a valid date range (end date on or after the start date).");
  }
  const year = input.startDate.slice(0, 4);
  const count = await database.collection("leave_requests").countDocuments({ _id: new RegExp(`^LV-${year}-`) as never });
  const request: LeaveRequest = {
    id: `LV-${year}-${String(count + 1).padStart(3, "0")}`,
    employeeId: input.employeeId,
    type: input.type,
    startDate: input.startDate,
    endDate: input.endDate,
    note: input.note?.trim() ? input.note.trim() : undefined,
    status: "pending",
    requestedBy: p.displayName,
    requestedAt: new Date().toISOString(),
  };
  const { id, ...rest } = request;
  await database.collection("leave_requests").insertOne({ _id: id as never, ...rest });
  await appendAudit(
    { actorUserId: p.userId, actorLabel: p.displayName, action: "LEAVE_REQUESTED", entityType: "leave_request", entityId: id, detail: `${id} ${input.type} leave requested for ${emp._id} ${emp.firstName} ${emp.lastName}, ${input.startDate} to ${input.endDate}. Awaiting a manager decision.`, ip: p.session.ip },
    database,
  );
  return request;
}

export async function decideLeaveRequest(p: Principal, requestId: string, decision: "approved" | "rejected", db?: Db): Promise<LeaveRequest> {
  const database = db ?? (await getDb());
  const doc = await database.collection("leave_requests").findOne({ _id: requestId as never });
  if (!doc) throw new HttpError(404, "Request not found.");
  const req = { id: requestId, ...doc } as unknown as LeaveRequest;
  const canDecide = canDecideLeave(
    { name: p.displayName, role: p.role === "super_admin" ? "Super Admin" : p.role === "finance" ? "Finance" : p.role === "manager" ? "Manager" : "Employee", employeeId: p.employeeId ?? undefined },
    req,
  );
  if (!canDecide) {
    throw new HttpError(403, req.employeeId === p.employeeId ? "You cannot decide your own leave request." : "Only a manager-level role can decide a pending request.");
  }
  const updated = decideLeave(req, { name: p.displayName, role: p.role === "super_admin" ? "Super Admin" : p.role === "finance" ? "Finance" : p.role === "manager" ? "Manager" : "Employee", employeeId: p.employeeId ?? undefined }, decision, new Date().toISOString());
  const { id, ...rest } = updated;
  await database.collection("leave_requests").replaceOne({ _id: id as never }, rest);
  const emp = await getEmployeeDoc(req.employeeId, database);
  await appendAudit(
    { actorUserId: p.userId, actorLabel: p.displayName, action: decision === "approved" ? "LEAVE_APPROVED" : "LEAVE_REJECTED", entityType: "leave_request", entityId: id, detail: `${id} (${emp ? `${emp._id} ${emp.firstName} ${emp.lastName}` : req.employeeId}, ${req.type}, ${req.startDate} to ${req.endDate}) ${decision} by ${p.displayName}.`, ip: p.session.ip },
    database,
  );
  return updated;
}

const FILING_MONEY = ["gpmTotal", "insuredTotal", "employeeContribTotal", "employerContribTotal", "payableTotal"];

export async function listFilings(db?: Db): Promise<(Filing & { xmlSha256?: string })[]> {
  const database = db ?? (await getDb());
  const docs = await database.collection("filings").find({}, { projection: { xml: 0 } }).sort({ period: 1 }).toArray();
  return docs.map(({ _id, ...rest }) => {
    const out: Record<string, unknown> = { ...rest };
    for (const k of FILING_MONEY) {
      const v = out[k];
      if (v && typeof v === "object" && "_bsontype" in (v as object)) out[k] = num(v as never);
      else if (v === null) delete out[k];
    }
    return { id: _id as unknown as string, ...out } as unknown as Filing & { xmlSha256?: string };
  });
}

export async function setFilingStatus(
  p: Principal,
  filingId: string,
  next: FilingStatus,
  receiptNo?: string,
  db?: Db,
): Promise<Filing> {
  requireCapability(p, "filings_write");
  const database = db ?? (await getDb());
  const doc = await database.collection("filings").findOne({ _id: filingId as never }, { projection: { xml: 0 } });
  if (!doc) throw new HttpError(404, "Filing not found.");
  const filing = { id: filingId, ...doc } as unknown as Filing;
  const order: FilingStatus[] = ["generated", "uploaded", "accepted"];
  if (order.indexOf(next) !== order.indexOf(filing.status) + 1) {
    throw new HttpError(400, `A filing moves one step at a time: Generated → Uploaded → Accepted. This filing is "${filing.status}".`);
  }
  if (next === "accepted" && !(receiptNo && receiptNo.trim())) {
    throw new HttpError(400, "Acceptance requires the official receipt number from EDS/EDAS — it is the only proof the obligation was met.");
  }
  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = { status: next };
  if (next === "uploaded") patch.uploadedAt = nowIso;
  if (next === "accepted") { patch.acceptedAt = nowIso; patch.receiptNo = receiptNo!.trim(); }
  await database.collection("filings").updateOne({ _id: filingId as never }, { $set: patch });
  await appendAudit(
    { actorUserId: p.userId, actorLabel: p.displayName, action: next === "uploaded" ? "FILING_UPLOADED" : "FILING_ACCEPTED", entityType: "filing", entityId: filingId, detail: next === "uploaded" ? `${filing.kind} for ${filing.period} marked as uploaded to ${filing.kind === "GPM313" ? "EDS (VMI)" : "EDAS (Sodra)"} by ${p.displayName}. Awaiting the official acceptance receipt.` : `${filing.kind} for ${filing.period} accepted — receipt No. ${receiptNo!.trim()} recorded by ${p.displayName}.`, ip: p.session.ip },
    database,
  );
  return { ...filing, ...patch } as Filing;
}
