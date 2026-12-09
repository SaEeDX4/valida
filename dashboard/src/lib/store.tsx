"use client";

/**
 * Local-MVP data layer.
 *
 * A repository-pattern store: all domain state lives behind this module's
 * interface (employees / runs / filings / leave / audit), persisted to
 * localStorage for the local verification build. The payroll domain logic
 * (src/lib/payroll) is fully DB-agnostic — swapping this store for the
 * PostgreSQL/Mongo data layer of the host Valida repo touches nothing
 * outside this file.
 */

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LT_2026 } from "./payroll/rules";
import {
  calculateMonthlyPayroll,
  monthlyGrossFromWeeklyHours,
  round2,
  type PayrollResult,
} from "./payroll/engine";
import { buildGpm313Data, buildSamData, type FilingKind, type FilingStatus } from "./filings";
import {
  canDecideLeave,
  decideLeave,
  type LeaveRequest,
  type LeaveType,
} from "./leave";

/* ---------------------------------- types --------------------------------- */

export type Role = "Super Admin" | "Finance" | "Manager" | "Employee";

export interface AppUser {
  id: string;
  name: string;
  role: Role;
  title: string;
  employeeId?: string; // set for the Employee self-service persona
}

export type ContractType = "indefinite" | "fixed-term";
export type EmployeeStatus = "active" | "cross-border-unresolved" | "on-leave";

export interface Employee {
  id: string; // EMP001 …
  firstName: string;
  lastName: string;
  title: string;
  department: string;
  email: string;
  contractType: ContractType;
  startDate: string;
  payType: "hourly" | "monthly";
  hourlyRate?: number;
  hoursPerWeek?: number;
  monthlySalary?: number;
  iban: string;
  npdRequested: boolean;
  pillarII: boolean;
  status: EmployeeStatus;
  taxResidency: string;
  workCountry: string;
}

export interface RunLine {
  employeeId: string;
  hoursWorked: number | null; // hourly staff only
  result: PayrollResult;
  paymentReference: string;
}

export type RunStatus = "calculated" | "approved" | "locked";

export interface PayrollRun {
  id: string;
  period: string; // YYYY-MM
  status: RunStatus;
  createdBy: string; // user id
  createdByName: string;
  approvedBy?: string;
  approvedByName?: string;
  lockedAt?: string;
  createdAt: string;
  ruleSetId: string;
  lines: RunLine[];
}

/** A statutory filing generated from one locked run. Amounts are a snapshot
 *  of the locked figures at generation time. Status flow is strictly
 *  generated → uploaded → accepted; "generated" never means "submitted". */
export interface Filing {
  id: string; // FIL-GPM313-2026-12
  kind: FilingKind;
  runId: string;
  period: string;
  status: FilingStatus;
  generatedBy: string;
  generatedAt: string;
  uploadedAt?: string;
  acceptedAt?: string;
  receiptNo?: string;
  /** GPM313 snapshot */
  gpmTotal?: number;
  /** SAM snapshot */
  insuredTotal?: number;
  employeeContribTotal?: number;
  employerContribTotal?: number;
  /** Amount to pay over (GPM total, or employee+employer Sodra). */
  payableTotal: number;
}

export type { LeaveRequest, LeaveType };

export interface AuditEntry {
  id: number;
  ts: string; // ISO datetime
  actor: string;
  action: string;
  detail: string;
}

/* ---------------------------------- users --------------------------------- */

export const USERS: AppUser[] = [
  { id: "USR-SHERVIN", name: "Shervin Fallahdoust", role: "Super Admin", title: "Founder & Managing Director" },
  { id: "USR-LAURA", name: "Laura Petrauskaitė", role: "Finance", title: "Finance Lead", employeeId: "EMP002" },
  { id: "USR-TOMAS", name: "Tomas Kazlauskas", role: "Manager", title: "Operations Manager", employeeId: "EMP003" },
  { id: "USR-SAEED", name: "Saeed Sharifzadeh", role: "Employee", title: "Cyber Security Specialist", employeeId: "EMP001" },
];

/* ---------------------------------- seed ---------------------------------- */

export const SEED_EMPLOYEES: Employee[] = [
  {
    id: "EMP001",
    firstName: "Saeed",
    lastName: "Sharifzadeh",
    title: "Cyber Security Specialist",
    department: "Security",
    email: "saeed@valida.example",
    contractType: "indefinite",
    startDate: "2026-11-30",
    payType: "hourly",
    hourlyRate: 30,
    hoursPerWeek: 32,
    iban: "LT601010012345678901",
    npdRequested: false,
    pillarII: false,
    status: "cross-border-unresolved",
    taxResidency: "Canada (to be confirmed)",
    workCountry: "Canada — remote",
  },
  {
    id: "EMP002",
    firstName: "Laura",
    lastName: "Petrauskaitė",
    title: "Finance Lead",
    department: "Finance",
    email: "laura@valida.example",
    contractType: "indefinite",
    startDate: "2026-12-01",
    payType: "monthly",
    monthlySalary: 2800,
    iban: "LT882140012345678902",
    npdRequested: true,
    pillarII: true,
    status: "active",
    taxResidency: "Lithuania",
    workCountry: "Lithuania",
  },
  {
    id: "EMP003",
    firstName: "Tomas",
    lastName: "Kazlauskas",
    title: "Operations Manager",
    department: "Operations",
    email: "tomas@valida.example",
    contractType: "indefinite",
    startDate: "2026-12-01",
    payType: "monthly",
    monthlySalary: 1500,
    iban: "LT357290012345678903",
    npdRequested: true,
    pillarII: false,
    status: "active",
    taxResidency: "Lithuania",
    workCountry: "Lithuania",
  },
  {
    id: "EMP004",
    firstName: "Greta",
    lastName: "Jankauskaitė",
    title: "Office Administrator",
    department: "Administration",
    email: "greta@valida.example",
    contractType: "fixed-term",
    startDate: "2026-12-15",
    payType: "monthly",
    monthlySalary: 1153,
    iban: "LT124010012345678904",
    npdRequested: true,
    pillarII: false,
    status: "active",
    taxResidency: "Lithuania",
    workCountry: "Lithuania",
  },
];

export const SEED_LEAVE_REQUESTS: LeaveRequest[] = [
  {
    id: "LV-2026-001",
    employeeId: "EMP002",
    type: "annual",
    startDate: "2026-12-21",
    endDate: "2026-12-23",
    note: "Family visit before the holidays.",
    status: "approved",
    requestedBy: "Laura Petrauskaitė",
    requestedAt: "2026-12-05T09:12:00.000Z",
    decidedBy: "Shervin Fallahdoust",
    decidedAt: "2026-12-05T15:40:00.000Z",
  },
  {
    id: "LV-2026-002",
    employeeId: "EMP001",
    type: "sick",
    startDate: "2026-12-07",
    endDate: "2026-12-08",
    note: "Flu — medical note provided to the MD.",
    status: "approved",
    requestedBy: "Saeed Sharifzadeh",
    requestedAt: "2026-12-07T07:05:00.000Z",
    decidedBy: "Shervin Fallahdoust",
    decidedAt: "2026-12-07T09:20:00.000Z",
  },
  {
    id: "LV-2026-003",
    employeeId: "EMP003",
    type: "annual",
    startDate: "2026-12-28",
    endDate: "2026-12-31",
    note: "End-of-year break.",
    status: "pending",
    requestedBy: "Tomas Kazlauskas",
    requestedAt: "2026-12-08T11:30:00.000Z",
  },
];

function seedAudit(): AuditEntry[] {
  const base: [string, string, string][] = [
    ["System", "RULESET_ACTIVATED", "Tax Rule Register LT-2026 v1.0 activated (VMI / Sodra 2026 published rates)."],
    ["Shervin Fallahdoust", "EMPLOYEE_CREATED", "EMP001 Saeed Sharifzadeh created — Cyber Security Specialist, €30.00/hr × 32 h/week."],
    ["Shervin Fallahdoust", "EMPLOYEE_FLAGGED", "EMP001 flagged Cross-Border — Unresolved (work country Canada). Final payslip issuance held."],
    ["Shervin Fallahdoust", "EMPLOYEE_CREATED", "EMP002 Laura Petrauskaitė created — Finance Lead, €2,800/mo, NPD on written request, pillar II elected."],
    ["Laura Petrauskaitė", "EMPLOYEE_CREATED", "EMP003 Tomas Kazlauskas created — Operations Manager, €1,500/mo, NPD on written request."],
    ["Laura Petrauskaitė", "EMPLOYEE_CREATED", "EMP004 Greta Jankauskaitė created — Office Administrator, €1,153/mo (minimum wage), fixed-term."],
    ["Laura Petrauskaitė", "LEAVE_REQUESTED", "LV-2026-001 annual leave requested for EMP002 Laura Petrauskaitė, 21–23 Dec 2026 (3 working days)."],
    ["Shervin Fallahdoust", "LEAVE_APPROVED", "LV-2026-001 (EMP002 Laura Petrauskaitė, annual, 21–23 Dec 2026) approved by Shervin Fallahdoust."],
    ["Saeed Sharifzadeh", "LEAVE_REQUESTED", "LV-2026-002 sick leave requested for EMP001 Saeed Sharifzadeh, 7–8 Dec 2026 (2 working days)."],
    ["Shervin Fallahdoust", "LEAVE_APPROVED", "LV-2026-002 (EMP001 Saeed Sharifzadeh, sick, 7–8 Dec 2026) approved by Shervin Fallahdoust."],
    ["Tomas Kazlauskas", "LEAVE_REQUESTED", "LV-2026-003 annual leave requested for EMP003 Tomas Kazlauskas, 28–31 Dec 2026 (4 working days). Awaiting a decision."],
    ["System", "BANK_STATUS", "Revolut Business connection checked — not connected (Phase 2). Payroll remains manual-payment + recorded."],
  ];
  const now = Date.now();
  return base.map(([actor, action, detail], i) => ({
    id: i + 1,
    ts: new Date(now - (base.length - i) * 3600_000).toISOString(),
    actor,
    action,
    detail,
  }));
}

/* ---------------------------------- store --------------------------------- */

export interface StoreState {
  user: AppUser | null;
  employees: Employee[];
  runs: PayrollRun[];
  filings: Filing[];
  leaveRequests: LeaveRequest[];
  audit: AuditEntry[];
}

interface StoreApi extends StoreState {
  ready: boolean;
  login: (userId: string) => void;
  logout: () => void;
  createRun: (period: string) => PayrollRun;
  approveRun: (runId: string) => { ok: boolean; error?: string };
  lockRun: (runId: string) => void;
  generateFilings: (runId: string) => { ok: boolean; error?: string };
  setFilingStatus: (filingId: string, next: FilingStatus, receiptNo?: string) => { ok: boolean; error?: string };
  createLeaveRequest: (input: {
    employeeId: string;
    type: LeaveType;
    startDate: string;
    endDate: string;
    note?: string;
  }) => { ok: boolean; error?: string; request?: LeaveRequest };
  decideLeaveRequest: (requestId: string, decision: "approved" | "rejected") => { ok: boolean; error?: string };
  logAudit: (action: string, detail: string) => void;
  resetDemo: () => void;
}

const StoreCtx = createContext<StoreApi | null>(null);
const STORAGE_KEY = "valida-dashboard-mvp-v1";

function initialState(): StoreState {
  return {
    user: null,
    employees: SEED_EMPLOYEES,
    runs: [],
    filings: [],
    leaveRequests: SEED_LEAVE_REQUESTS,
    audit: seedAudit(),
  };
}

export function grossForEmployee(emp: Employee): { gross: number; hours: number | null } {
  if (emp.payType === "hourly") {
    return {
      gross: monthlyGrossFromWeeklyHours(emp.hourlyRate ?? 0, emp.hoursPerWeek ?? 0),
      hours: Math.round(((emp.hoursPerWeek ?? 0) * 52) / 12 * 100) / 100,
    };
  }
  return { gross: emp.monthlySalary ?? 0, hours: null };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StoreState>(initialState);
  const [ready, setReady] = useState(false);
  const auditSeq = useRef(1000);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoreState;
        if (parsed && Array.isArray(parsed.employees) && Array.isArray(parsed.audit)) {
          // Phase 2 fields may be absent in a Phase 1 save — merge the seeds in.
          setState({
            ...initialState(),
            ...parsed,
            filings: Array.isArray(parsed.filings) ? parsed.filings : [],
            leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : SEED_LEAVE_REQUESTS,
          });
        }
      }
    } catch {
      /* corrupted storage → fall back to seed */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, ready]);

  const api = useMemo<StoreApi>(() => {
    const pushAudit = (s: StoreState, actor: string, action: string, detail: string): AuditEntry[] => [
      ...s.audit,
      { id: ++auditSeq.current, ts: new Date().toISOString(), actor, action, detail },
    ];
    return {
      ...state,
      ready,
      login: (userId) => {
        const u = USERS.find((x) => x.id === userId);
        if (!u) return;
        setState((s) => ({ ...s, user: u, audit: pushAudit(s, u.name, "LOGIN", `${u.name} signed in (${u.role}) — local demo session.`) }));
      },
      logout: () => setState((s) => ({ ...s, user: null })),
      logAudit: (action, detail) =>
        setState((s) => ({ ...s, audit: pushAudit(s, s.user?.name ?? "System", action, detail) })),
      createRun: (period) => {
        const runId = `RUN-${period}`;
        const lines: RunLine[] = state.employees.map((emp) => {
          const { gross, hours } = grossForEmployee(emp);
          const result = calculateMonthlyPayroll(
            { grossMonthly: gross, npdRequested: emp.npdRequested, pillarII: emp.pillarII, contractType: emp.contractType },
            LT_2026,
          );
          return {
            employeeId: emp.id,
            hoursWorked: hours,
            result,
            paymentReference: `PAY-${period}-${emp.id}`,
          };
        });
        const run: PayrollRun = {
          id: runId,
          period,
          status: "calculated",
          createdBy: state.user?.id ?? "system",
          createdByName: state.user?.name ?? "System",
          createdAt: new Date().toISOString(),
          ruleSetId: LT_2026.id,
          lines,
        };
        setState((s) => ({
          ...s,
          runs: [...s.runs.filter((r) => r.id !== runId), run],
          audit: pushAudit(s, state.user?.name ?? "System", "PAYROLL_RUN_CREATED", `${runId} calculated for ${lines.length} employees under RuleSet ${LT_2026.id} v${LT_2026.version}.`),
        }));
        return run;
      },
      approveRun: (runId) => {
        const run = state.runs.find((r) => r.id === runId);
        if (!run) return { ok: false, error: "Run not found." };
        if (!state.user) return { ok: false, error: "Not signed in." };
        // FOUR-EYES: the approver must differ from the creator.
        if (run.createdBy === state.user.id) {
          return { ok: false, error: "Four-eyes rule: the person who created this run cannot approve it. Switch to a different approver (e.g. Finance or the Managing Director)." };
        }
        setState((s) => ({
          ...s,
          runs: s.runs.map((r) =>
            r.id === runId ? { ...r, status: "approved" as RunStatus, approvedBy: state.user!.id, approvedByName: state.user!.name } : r,
          ),
          audit: pushAudit(s, state.user!.name, "PAYROLL_RUN_APPROVED", `${runId} approved by ${state.user!.name} (created by ${run.createdByName}).`),
        }));
        return { ok: true };
      },
      lockRun: (runId) => {
        setState((s) => ({
          ...s,
          runs: s.runs.map((r) => (r.id === runId ? { ...r, status: "locked" as RunStatus, lockedAt: new Date().toISOString() } : r)),
          audit: pushAudit(s, state.user?.name ?? "System", "PAYROLL_RUN_LOCKED", `${runId} locked. Figures are final; corrections require a new adjustment run.`),
        }));
      },
      generateFilings: (runId) => {
        const run = state.runs.find((r) => r.id === runId);
        if (!run) return { ok: false, error: "Run not found." };
        if (run.status !== "locked") {
          return { ok: false, error: "Filings can only be generated from a locked run. Approve and lock the run first — declaration figures must be the final, locked payslip figures." };
        }
        if (state.filings.some((f) => f.runId === runId)) {
          return { ok: false, error: "Filings were already generated for this run. A locked run's declarations are generated once, from its final figures." };
        }
        const actor = state.user?.name ?? "System";
        const nowIso = new Date().toISOString();
        let gpm: ReturnType<typeof buildGpm313Data>;
        let sam: ReturnType<typeof buildSamData>;
        try {
          gpm = buildGpm313Data(run, state.employees);
          sam = buildSamData(run, state.employees);
        } catch (e) {
          return { ok: false, error: e instanceof Error ? e.message : "Generation failed." };
        }
        const newFilings: Filing[] = [
          {
            id: `FIL-GPM313-${run.period}`,
            kind: "GPM313",
            runId: run.id,
            period: run.period,
            status: "generated",
            generatedBy: actor,
            generatedAt: nowIso,
            gpmTotal: gpm.totals.gpm,
            payableTotal: gpm.totals.gpm,
          },
          {
            id: `FIL-SAM-${run.period}`,
            kind: "SAM",
            runId: run.id,
            period: run.period,
            status: "generated",
            generatedBy: actor,
            generatedAt: nowIso,
            insuredTotal: sam.totals.insuredIncome,
            employeeContribTotal: sam.totals.employeeTotal,
            employerContribTotal: sam.totals.employerTotal,
            payableTotal: Math.round((sam.totals.employeeTotal + sam.totals.employerTotal) * 100) / 100,
          },
        ];
        setState((s) => {
          let audit = pushAudit(s, actor, "FILING_GENERATED", `GPM313 for ${run.period} generated from locked ${run.id} — GPM payable ${gpm.totals.gpm.toFixed(2)} EUR. File generated only; not submitted.`);
          audit = [...audit, { id: ++auditSeq.current, ts: nowIso, actor, action: "FILING_GENERATED", detail: `SAM for ${run.period} generated from locked ${run.id} — Sodra payable ${(sam.totals.employeeTotal + sam.totals.employerTotal).toFixed(2)} EUR (employee ${sam.totals.employeeTotal.toFixed(2)} + employer ${sam.totals.employerTotal.toFixed(2)}). File generated only; not submitted.` }];
          return { ...s, filings: [...s.filings, ...newFilings], audit };
        });
        return { ok: true };
      },
      setFilingStatus: (filingId, next, receiptNo) => {
        const filing = state.filings.find((f) => f.id === filingId);
        if (!filing) return { ok: false, error: "Filing not found." };
        const order: FilingStatus[] = ["generated", "uploaded", "accepted"];
        if (order.indexOf(next) !== order.indexOf(filing.status) + 1) {
          return { ok: false, error: `A filing moves one step at a time: Generated → Uploaded → Accepted. This filing is "${filing.status}".` };
        }
        if (next === "accepted" && !(receiptNo && receiptNo.trim())) {
          return { ok: false, error: "Acceptance requires the official receipt number from EDS/EDAS — it is the only proof the obligation was met." };
        }
        const actor = state.user?.name ?? "System";
        const nowIso = new Date().toISOString();
        setState((s) => ({
          ...s,
          filings: s.filings.map((f) =>
            f.id === filingId
              ? {
                  ...f,
                  status: next,
                  ...(next === "uploaded" ? { uploadedAt: nowIso } : {}),
                  ...(next === "accepted" ? { acceptedAt: nowIso, receiptNo: receiptNo!.trim() } : {}),
                }
              : f,
          ),
          audit: pushAudit(
            s,
            actor,
            next === "uploaded" ? "FILING_UPLOADED" : "FILING_ACCEPTED",
            next === "uploaded"
              ? `${filing.kind} for ${filing.period} marked as uploaded to ${filing.kind === "GPM313" ? "EDS (VMI)" : "EDAS (Sodra)"} by ${actor}. Awaiting the official acceptance receipt.`
              : `${filing.kind} for ${filing.period} accepted — receipt No. ${receiptNo!.trim()} recorded by ${actor}.`,
          ),
        }));
        return { ok: true };
      },
      createLeaveRequest: (input) => {
        if (!state.user) return { ok: false, error: "Not signed in." };
        const emp = state.employees.find((e) => e.id === input.employeeId);
        if (!emp) return { ok: false, error: "Employee not found." };
        if (!input.startDate || !input.endDate || input.endDate < input.startDate) {
          return { ok: false, error: "Choose a valid date range (end date on or after the start date)." };
        }
        const year = input.startDate.slice(0, 4);
        const seq = state.leaveRequests.filter((r) => r.id.startsWith(`LV-${year}-`)).length + 1;
        const request: LeaveRequest = {
          id: `LV-${year}-${String(seq).padStart(3, "0")}`,
          employeeId: input.employeeId,
          type: input.type,
          startDate: input.startDate,
          endDate: input.endDate,
          note: input.note?.trim() ? input.note.trim() : undefined,
          status: "pending",
          requestedBy: state.user.name,
          requestedAt: new Date().toISOString(),
        };
        setState((s) => ({
          ...s,
          leaveRequests: [...s.leaveRequests, request],
          audit: pushAudit(s, state.user!.name, "LEAVE_REQUESTED", `${request.id} ${input.type} leave requested for ${emp.id} ${emp.firstName} ${emp.lastName}, ${input.startDate} to ${input.endDate}. Awaiting a manager decision.`),
        }));
        return { ok: true, request };
      },
      decideLeaveRequest: (requestId, decision) => {
        if (!state.user) return { ok: false, error: "Not signed in." };
        const req = state.leaveRequests.find((r) => r.id === requestId);
        if (!req) return { ok: false, error: "Request not found." };
        const decider = { name: state.user.name, role: state.user.role, employeeId: state.user.employeeId };
        if (!canDecideLeave(decider, req)) {
          return {
            ok: false,
            error:
              req.employeeId === state.user.employeeId
                ? "You cannot decide your own leave request — a manager or the MD must do it."
                : "Only a manager-level role (Super Admin, Finance, Manager) can decide a pending request.",
          };
        }
        const updated = decideLeave(req, decider, decision, new Date().toISOString());
        const emp = state.employees.find((e) => e.id === req.employeeId);
        setState((s) => ({
          ...s,
          leaveRequests: s.leaveRequests.map((r) => (r.id === requestId ? updated : r)),
          audit: pushAudit(
            s,
            state.user!.name,
            decision === "approved" ? "LEAVE_APPROVED" : "LEAVE_REJECTED",
            `${req.id} (${emp ? `${emp.id} ${emp.firstName} ${emp.lastName}` : req.employeeId}, ${req.type}, ${req.startDate} to ${req.endDate}) ${decision} by ${state.user!.name}.`,
          ),
        }));
        return { ok: true };
      },
      resetDemo: () => {
        localStorage.removeItem(STORAGE_KEY);
        auditSeq.current = 1000;
        setState(initialState());
      },
    };
  }, [state, ready]);

  return <StoreCtx.Provider value={api}>{children}</StoreCtx.Provider>;
}

export function useStore(): StoreApi {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

export function runTotals(run: PayrollRun) {
  // Sums are rounded to cents at every step: run totals are money, and they
  // must agree to the cent with the filing totals built from the same lines.
  return run.lines.reduce(
    (acc, l) => ({
      gross: round2(acc.gross + l.result.gross),
      gpm: round2(acc.gpm + l.result.gpm),
      sodraEmployee: round2(acc.sodraEmployee + l.result.sodraEmployee),
      net: round2(acc.net + l.result.net),
      employerSodra: round2(acc.employerSodra + l.result.employerSodra),
      totalCost: round2(acc.totalCost + l.result.totalEmployerCost),
    }),
    { gross: 0, gpm: 0, sodraEmployee: 0, net: 0, employerSodra: 0, totalCost: 0 },
  );
}
