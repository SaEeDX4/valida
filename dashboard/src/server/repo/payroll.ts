/**
 * Payroll domain, server-side (PRODUCTION-SPEC §3.2/§5.3). All figures are
 * computed HERE by the existing pure engine — the client never submits a
 * figure. Approval and lock re-verify the SHA-256 figures hash; four-eyes
 * is enforced in this layer, not the UI.
 */

import { createHash } from "crypto";
import type { Db } from "mongodb";
import { getDb } from "../db";
import { dec, num } from "../money";
import { appendAudit } from "../audit";
import { HttpError, type Principal } from "../auth/guard";
import { requireCapability } from "../auth/guard";
import { LT_2026 } from "@/lib/payroll/rules";
import {
  calculateMonthlyPayroll,
  hourlyGross,
  monthlyGrossFromWeeklyHours,
  round2,
  type PayrollResult,
} from "@/lib/payroll/engine";
import { buildGpm313Data, buildSamData, gpm313ToXml, samToXml } from "@/lib/filings";
import type { Employee, Filing, PayrollRun, RunLine } from "@/lib/store";
import { employeeToClient, getEmployeeDoc, listEmployeeDocs, type EmployeeDoc } from "./employees";

/* ------------------------------ line computation --------------------------- */

export function grossForEmployee(emp: Employee): { gross: number; hours: number | null } {
  if (emp.payType === "hourly") {
    return {
      gross: monthlyGrossFromWeeklyHours(emp.hourlyRate ?? 0, emp.hoursPerWeek ?? 0),
      hours: Math.round(((emp.hoursPerWeek ?? 0) * 52) / 12 * 100) / 100,
    };
  }
  return { gross: emp.monthlySalary ?? 0, hours: null };
}

export function computeLine(
  emp: Employee,
  period: string,
  hoursWorked: number | null,
  adjustment: number,
  adjustmentReason?: string,
  useDefaultGross = true,
): RunLine {
  let base: number;
  if (emp.payType === "hourly") {
    base = useDefaultGross
      ? monthlyGrossFromWeeklyHours(emp.hourlyRate ?? 0, emp.hoursPerWeek ?? 0)
      : hourlyGross(emp.hourlyRate ?? 0, hoursWorked ?? 0);
  } else {
    base = emp.monthlySalary ?? 0;
  }
  const result = calculateMonthlyPayroll(
    { grossMonthly: round2(base + adjustment), npdRequested: emp.npdRequested, pillarII: emp.pillarII, contractType: emp.contractType },
    LT_2026,
  );
  return { employeeId: emp.id, hoursWorked, adjustment, adjustmentReason, result, paymentReference: `PAY-${period}-${emp.id}` };
}

export function buildRunLines(period: string, employees: Employee[], grossOverrides: Record<string, number> = {}): RunLine[] {
  return employees.map((emp) => {
    const { gross, hours } = grossForEmployee(emp);
    const override = grossOverrides[emp.id];
    if (override !== undefined && emp.payType === "monthly") {
      return computeLine(emp, period, hours, round2(override - gross), "Contract gross at the time");
    }
    return computeLine(emp, period, hours, 0);
  });
}

/* --------------------------------- storage --------------------------------- */

const RESULT_MONEY = [
  "gross", "npd", "taxableIncome", "gpm", "sodraVsd", "sodraPsd", "sodraPillarII",
  "sodraEmployee", "sodraBase", "net", "employerSodra", "totalEmployerCost",
] as const;

interface RunDoc {
  _id: string;
  period: string;
  status: PayrollRun["status"];
  offCycle?: boolean;
  createdBy: string;
  createdByName: string;
  approvedBy?: string;
  approvedByName?: string;
  figuresHash?: string;
  varianceNotes?: Record<string, string>;
  lockedAt?: string;
  createdAt: string;
  ruleSetId: string;
  adjustmentOf: string | null;
}

interface LineDoc {
  _id: string;
  runId: string;
  employeeId: string;
  hoursWorked: number | null;
  adjustment?: number;
  adjustmentReason?: string;
  result: Record<string, unknown>;
  paymentReference: string;
}

function lineToDoc(runId: string, line: RunLine): LineDoc {
  const result: Record<string, unknown> = { ...line.result };
  for (const f of RESULT_MONEY) result[f] = dec(line.result[f]);
  return {
    _id: `${runId}:${line.employeeId}`,
    runId,
    employeeId: line.employeeId,
    hoursWorked: line.hoursWorked,
    adjustment: line.adjustment,
    adjustmentReason: line.adjustmentReason,
    result,
    paymentReference: line.paymentReference,
  };
}

function docToLine(doc: LineDoc): RunLine {
  const result: Record<string, unknown> = { ...doc.result };
  for (const f of RESULT_MONEY) result[f] = num(result[f] as never);
  return {
    employeeId: doc.employeeId,
    hoursWorked: doc.hoursWorked,
    adjustment: doc.adjustment,
    adjustmentReason: doc.adjustmentReason,
    result: result as unknown as PayrollResult,
    paymentReference: doc.paymentReference,
  };
}

/** SHA-256 of the canonical serialised lines (PRODUCTION-SPEC §3.2). */
export function figuresHashOf(lines: RunLine[], period: string): string {
  const s = [...lines]
    .sort((a, b) => a.employeeId.localeCompare(b.employeeId))
    .map((l) => `${l.employeeId}:${l.result.gross.toFixed(2)}:${l.result.npd.toFixed(2)}:${l.result.gpm.toFixed(2)}:${l.result.sodraEmployee.toFixed(2)}:${l.result.net.toFixed(2)}`)
    .join("|");
  return createHash("sha256").update(`${period}‖${s}`).digest("hex");
}

async function assembleRun(db: Db, doc: RunDoc): Promise<PayrollRun> {
  const lineDocs = (await db.collection("payroll_lines").find({ runId: doc._id }).toArray()) as unknown as LineDoc[];
  const lines = lineDocs.map(docToLine).sort((a, b) => a.employeeId.localeCompare(b.employeeId));
  return { ...doc, id: doc._id, lines } as unknown as PayrollRun;
}

export async function getRun(runId: string, db?: Db): Promise<PayrollRun | null> {
  const database = db ?? (await getDb());
  const doc = (await database.collection("payroll_runs").findOne({ _id: runId as never })) as unknown as RunDoc | null;
  if (!doc) return null;
  return assembleRun(database, doc);
}

export async function listRuns(db?: Db): Promise<PayrollRun[]> {
  const database = db ?? (await getDb());
  const docs = (await database.collection("payroll_runs").find({}).sort({ period: 1 }).toArray()) as unknown as RunDoc[];
  const out: PayrollRun[] = [];
  for (const d of docs) out.push(await assembleRun(database, d));
  return out;
}

export async function writeRun(db: Db, run: PayrollRun): Promise<void> {
  const { lines, ...meta } = run;
  const doc: RunDoc = { ...meta, _id: run.id, adjustmentOf: null };
  await db.collection("payroll_runs").replaceOne({ _id: run.id as never }, doc, { upsert: true });
  await db.collection("payroll_lines").deleteMany({ runId: run.id });
  if (lines.length) await db.collection<LineDoc>("payroll_lines").insertMany(lines.map((l) => lineToDoc(run.id, l)));
}

/* -------------------------------- operations ------------------------------- */

export async function createRun(p: Principal, period: string, opts: { offCycle?: boolean } = {}, db?: Db): Promise<PayrollRun> {
  requireCapability(p, "payroll_write");
  const database = db ?? (await getDb());
  const runId = `RUN-${period}${opts.offCycle ? "-OC" : ""}`;
  const existing = await getRun(runId, database);
  if (existing && existing.status !== "calculated") {
    throw new HttpError(409, "A run for this period already exists and has left the Prepare step.");
  }
  const empDocs = await listEmployeeDocs(database);
  const employees = empDocs.map((d) => employeeToClient(d, { revealIban: true }));
  const run: PayrollRun = {
    id: runId,
    period,
    status: "calculated",
    offCycle: opts.offCycle ?? false,
    createdBy: p.userId,
    createdByName: p.displayName,
    createdAt: new Date().toISOString(),
    ruleSetId: LT_2026.id,
    varianceNotes: {},
    lines: buildRunLines(period, employees),
  };
  run.figuresHash = figuresHashOf(run.lines, period);
  await writeRun(database, run);
  await appendAudit(
    { actorUserId: p.userId, actorLabel: p.displayName, action: "PAYROLL_RUN_CREATED", entityType: "payroll_run", entityId: runId, detail: `${runId} calculated for ${run.lines.length} employees under RuleSet ${LT_2026.id} v${LT_2026.version}${run.offCycle ? " (off-cycle)" : ""}.`, ip: p.session.ip },
    database,
  );
  return run;
}

export async function updateRunLine(
  p: Principal,
  runId: string,
  employeeId: string,
  patch: { hoursWorked?: number; adjustment?: number; adjustmentReason?: string },
  db?: Db,
): Promise<PayrollRun> {
  requireCapability(p, "payroll_write");
  const database = db ?? (await getDb());
  const run = await getRun(runId, database);
  if (!run) throw new HttpError(404, "Run not found.");
  if (run.status !== "calculated") throw new HttpError(409, "This run has left the Prepare step — its figures are frozen. Corrections go into a new run.");
  const empDoc = await getEmployeeDoc(employeeId, database);
  const line = run.lines.find((l) => l.employeeId === employeeId);
  if (!empDoc || !line) throw new HttpError(404, "Employee is not part of this run.");
  const emp = employeeToClient(empDoc, { revealIban: true });
  const hours = patch.hoursWorked !== undefined ? patch.hoursWorked : line.hoursWorked;
  const adjustment = patch.adjustment !== undefined ? patch.adjustment : (line.adjustment ?? 0);
  const reason = patch.adjustmentReason !== undefined ? patch.adjustmentReason : line.adjustmentReason;
  if (adjustment !== 0 && !(reason && reason.trim())) {
    throw new HttpError(400, "A one-off adjustment needs a reason — it is written to the audit log and shown to the approver.");
  }
  const updated = computeLine(emp, run.period, hours, adjustment, reason, patch.hoursWorked === undefined);
  run.lines = run.lines.map((l) => (l.employeeId === employeeId ? updated : l));
  run.figuresHash = figuresHashOf(run.lines, run.period);
  await writeRun(database, run);
  await appendAudit(
    { actorUserId: p.userId, actorLabel: p.displayName, action: "PAYROLL_LINE_EDITED", entityType: "payroll_run", entityId: runId, detail: `${runId} line for ${emp.id} ${emp.firstName} ${emp.lastName} edited by ${p.displayName}: hours ${hours ?? "—"}, adjustment ${adjustment.toFixed(2)} EUR${reason ? ` (${reason})` : ""} → gross ${updated.result.gross.toFixed(2)}, net ${updated.result.net.toFixed(2)}.`, ip: p.session.ip },
    database,
  );
  return run;
}

export async function setVarianceNote(p: Principal, runId: string, employeeId: string, note: string, db?: Db): Promise<PayrollRun> {
  requireCapability(p, "payroll_write");
  const database = db ?? (await getDb());
  const run = await getRun(runId, database);
  if (!run) throw new HttpError(404, "Run not found.");
  run.varianceNotes = { ...run.varianceNotes, [employeeId]: note };
  await writeRun(database, run);
  return run;
}

export async function approveRun(p: Principal, runId: string, db?: Db): Promise<PayrollRun> {
  requireCapability(p, "payroll_approve");
  const database = db ?? (await getDb());
  const run = await getRun(runId, database);
  if (!run) throw new HttpError(404, "Run not found.");
  if (run.status !== "calculated") throw new HttpError(409, "Only a calculated run can be approved.");
  // FOUR-EYES — data-layer rule (PRODUCTION-SPEC §4.5 layer 3).
  if (run.createdBy === p.userId) {
    throw new HttpError(403, "Four-eyes rule: the person who created this run cannot approve it.");
  }
  // Figures integrity: recompute and compare with the hash stored at calculation.
  const recomputed = figuresHashOf(run.lines, run.period);
  if (run.figuresHash && run.figuresHash !== recomputed) {
    throw new HttpError(409, "Figures hash mismatch — the stored lines no longer match the figures recorded at calculation. Approval is blocked.");
  }
  run.status = "approved";
  run.approvedBy = p.userId;
  run.approvedByName = p.displayName;
  run.figuresHash = recomputed;
  await writeRun(database, run);
  await appendAudit(
    { actorUserId: p.userId, actorLabel: p.displayName, action: "PAYROLL_RUN_APPROVED", entityType: "payroll_run", entityId: runId, detail: `${runId} approved by ${p.displayName} (created by ${run.createdByName}). Figures hash ${recomputed.slice(0, 12)}… — approval is bound to these figures.`, ip: p.session.ip },
    database,
  );
  return run;
}

export async function lockRun(p: Principal, runId: string, db?: Db): Promise<PayrollRun> {
  requireCapability(p, "payroll_approve");
  const database = db ?? (await getDb());
  const run = await getRun(runId, database);
  if (!run) throw new HttpError(404, "Run not found.");
  if (run.status !== "approved") throw new HttpError(409, "Only an approved run can be locked.");
  const recomputed = figuresHashOf(run.lines, run.period);
  if (run.figuresHash !== recomputed) {
    throw new HttpError(409, "Figures hash mismatch at lock — the approved figures have changed. Lock is blocked.");
  }
  run.status = "locked";
  run.lockedAt = new Date().toISOString();
  await writeRun(database, run);
  await issuePayslips(database, run);
  await appendAudit(
    { actorUserId: p.userId, actorLabel: p.displayName, action: "PAYROLL_RUN_LOCKED", entityType: "payroll_run", entityId: runId, detail: `${runId} locked. Figures are final; corrections require a new adjustment run. ${run.lines.length} payslips issued.`, ip: p.session.ip },
    database,
  );
  return run;
}

/** Issue the payslip documents for a locked run — the 50-year payroll
 *  record (PRODUCTION-SPEC §3.2). Shared by lockRun and the seed. */
export async function issuePayslips(database: Db, run: PayrollRun): Promise<void> {
  const empDocs = await listEmployeeDocs(database);
  const byId = new Map(empDocs.map((d) => [d._id, d]));
  for (const line of run.lines) {
    const emp = byId.get(line.employeeId);
    const held = emp?.status === "cross-border-unresolved";
    const document = {
      employeeId: line.employeeId,
      employeeName: emp ? `${emp.firstName} ${emp.lastName}` : line.employeeId,
      title: emp?.title ?? "",
      department: emp?.department ?? "",
      period: run.period,
      paymentReference: line.paymentReference,
      hoursWorked: line.hoursWorked,
      result: Object.fromEntries(
        Object.entries(line.result).map(([k, v]) => [k, typeof v === "number" && (RESULT_MONEY as readonly string[]).includes(k) ? dec(v) : v]),
      ),
      heldReason: held ? "Cross-Border — Unresolved: final payslip issuance held until management confirms the applicable tax/social-security regime." : null,
    };
    await database.collection("payslips").replaceOne(
      { _id: `PSL-${run.period}-${line.employeeId}` as never },
      { _id: `PSL-${run.period}-${line.employeeId}`, runId: run.id, lineId: `${run.id}:${line.employeeId}`, employeeId: line.employeeId, period: run.period, document, issuedAt: new Date(), viewCount: 0 },
      { upsert: true },
    );
  }
}

/** Expected bank payments for every locked run — the payroll side of
 *  reconciliation (server twin of the client's helper; pay date = last
 *  day of the run's period month). */
export function expectedPaymentsServer(runs: PayrollRun[], employees: Employee[]): import("@/lib/bank/logic").ExpectedPayment[] {
  const out: import("@/lib/bank/logic").ExpectedPayment[] = [];
  for (const run of runs) {
    if (run.status !== "locked") continue;
    const [y, m] = run.period.split("-").map(Number);
    const payDate = new Date(y, m, 0).toISOString().slice(0, 10);
    for (const line of run.lines) {
      const emp = employees.find((e) => e.id === line.employeeId);
      out.push({
        runId: run.id,
        period: run.period,
        employeeId: line.employeeId,
        employeeName: emp ? `${emp.firstName} ${emp.lastName}` : line.employeeId,
        amount: line.result.net,
        reference: line.paymentReference,
        payDate,
      });
    }
  }
  return out;
}

/* --------------------------------- filings --------------------------------- */

export async function generateFilings(p: Principal, runId: string, db?: Db): Promise<Filing[]> {
  requireCapability(p, "filings_write");
  const database = db ?? (await getDb());
  const run = await getRun(runId, database);
  if (!run) throw new HttpError(404, "Run not found.");
  if (run.status !== "locked") throw new HttpError(409, "Filings can only be generated from a locked run.");
  const existing = await database.collection("filings").countDocuments({ runId });
  if (existing > 0) throw new HttpError(409, "Filings were already generated for this run.");
  const empDocs: EmployeeDoc[] = await listEmployeeDocs(database);
  const employees = empDocs.map((d) => employeeToClient(d, { revealIban: true }));
  const gpm = buildGpm313Data(run, employees);
  const sam = buildSamData(run, employees);
  const nowIso = new Date().toISOString();
  const filings: (Filing & { xml: string; xmlSha256: string })[] = [
    {
      id: `FIL-GPM313-${run.period}`, kind: "GPM313", runId: run.id, period: run.period, status: "generated",
      generatedBy: p.displayName, generatedAt: nowIso, gpmTotal: gpm.totals.gpm, payableTotal: gpm.totals.gpm,
      xml: gpm313ToXml(gpm), xmlSha256: "",
    },
    {
      id: `FIL-SAM-${run.period}`, kind: "SAM", runId: run.id, period: run.period, status: "generated",
      generatedBy: p.displayName, generatedAt: nowIso,
      insuredTotal: sam.totals.insuredIncome, employeeContribTotal: sam.totals.employeeTotal,
      employerContribTotal: sam.totals.employerTotal,
      payableTotal: round2(sam.totals.employeeTotal + sam.totals.employerTotal),
      xml: samToXml(sam), xmlSha256: "",
    },
  ];
  for (const f of filings) {
    f.xmlSha256 = createHash("sha256").update(f.xml).digest("hex");
    const { id, ...rest } = f;
    const stored: Record<string, unknown> = { ...rest };
    for (const k of ["gpmTotal", "insuredTotal", "employeeContribTotal", "employerContribTotal", "payableTotal"] as const) {
      if (typeof stored[k] === "number") stored[k] = dec(stored[k] as number);
    }
    await database.collection<{ _id: string; [key: string]: unknown }>("filings").insertOne({ _id: id, ...stored });
    await appendAudit(
      { actorUserId: p.userId, actorLabel: p.displayName, action: "FILING_GENERATED", entityType: "filing", entityId: id, detail: `${f.kind} for ${run.period} generated from locked ${run.id} — payable ${f.payableTotal.toFixed(2)} EUR. File generated only; not submitted.`, ip: p.session.ip },
      database,
    );
  }
  return filings.map(({ xml, xmlSha256, ...f }) => ({ ...f, xmlSha256 }) as Filing & { xmlSha256: string });
}
