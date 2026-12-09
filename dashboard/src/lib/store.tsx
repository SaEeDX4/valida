"use client";

/**
 * Local-build data layer (v2).
 *
 * A repository-pattern store: all domain state lives behind this module's
 * interface (employees / runs / filings / leave / audit / bank), persisted
 * to localStorage for the local verification build. The payroll domain logic
 * (src/lib/payroll) and bank ledger logic (src/lib/bank) are pure and
 * DB-agnostic — swapping this store for the host repo's server data layer
 * touches nothing outside this file.
 */

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LT_2026 } from "./payroll/rules";
import {
  calculateMonthlyPayroll,
  hourlyGross,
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
import {
  buildDemoBankData,
  type BankSnapshot,
  type ExpectedPayment,
  type LedgerFilters,
} from "./bank";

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
  /** One-off adjustment applied on top of the contract gross (± EUR).
   *  Optional so pre-v2 fixtures stay valid; treat undefined as 0. */
  adjustment?: number;
  adjustmentReason?: string;
  result: PayrollResult;
  paymentReference: string;
}

export type RunStatus = "calculated" | "approved" | "locked";

export interface PayrollRun {
  id: string;
  period: string; // YYYY-MM
  status: RunStatus;
  offCycle?: boolean;
  createdBy: string; // user id
  createdByName: string;
  approvedBy?: string;
  approvedByName?: string;
  /** Hash of lines + totals recorded at approval — approval is bound to
   *  the reviewed figures; edits are impossible after approval, so the
   *  locked figures are the approved figures by construction. */
  figuresHash?: string;
  /** Mandatory explanations for flagged variances, keyed by employeeId. */
  varianceNotes?: Record<string, string>;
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

export interface BankView {
  id: string;
  name: string;
  filters: LedgerFilters;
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
    startDate: "2026-11-02",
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
    startDate: "2026-11-02",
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

/* ------------------------------ run building ------------------------------ */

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
    // Default month: gross from the UNROUNDED average hours (€30 × 32 h/week
    // = €4,160.00 exactly — see engine.monthlyGrossFromWeeklyHours). Only an
    // explicitly edited hours figure switches to rate × hours.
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

export function buildRunLines(
  period: string,
  employees: Employee[],
  grossOverrides: Record<string, number> = {},
): RunLine[] {
  return employees.map((emp) => {
    const { gross, hours } = grossForEmployee(emp);
    const override = grossOverrides[emp.id];
    if (override !== undefined && emp.payType === "monthly") {
      // Historical gross (e.g. a salary that has since changed): express the
      // difference as the line's adjustment so the engine input stays honest.
      return computeLine(emp, period, hours, round2(override - gross), "Contract gross at the time");
    }
    return computeLine(emp, period, hours, 0);
  });
}

/** FNV-1a hash of the run's money figures — recorded at approval time. */
export function figuresHash(run: PayrollRun): string {
  const s = run.lines
    .map((l) => `${l.employeeId}:${l.result.gross}:${l.result.npd}:${l.result.gpm}:${l.result.sodraEmployee}:${l.result.net}`)
    .join("|");
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** The seeded, already-locked November 2026 run. Laura and Tomas were on
 *  payroll in November (Tomas at his then-salary of €1,380 — raised to
 *  €1,500 from 1 December); Saeed joined 30 Nov (first payroll: December)
 *  and Greta joins 15 Dec. */
function seedNovemberRun(): PayrollRun {
  const emps = SEED_EMPLOYEES.filter((e) => e.id === "EMP002" || e.id === "EMP003");
  const lines = buildRunLines("2026-11", emps, { EMP003: 1380 });
  const run: PayrollRun = {
    id: "RUN-2026-11",
    period: "2026-11",
    status: "locked",
    createdBy: "USR-LAURA",
    createdByName: "Laura Petrauskaitė",
    approvedBy: "USR-SHERVIN",
    approvedByName: "Shervin Fallahdoust",
    lockedAt: "2026-11-28T15:30:00.000Z",
    createdAt: "2026-11-27T10:00:00.000Z",
    ruleSetId: LT_2026.id,
    varianceNotes: {},
    lines,
  };
  run.figuresHash = figuresHash(run);
  return run;
}

function seedNovemberFilings(run: PayrollRun): Filing[] {
  const gpm = buildGpm313Data(run, SEED_EMPLOYEES);
  const sam = buildSamData(run, SEED_EMPLOYEES);
  return [
    {
      id: "FIL-GPM313-2026-11", kind: "GPM313", runId: run.id, period: "2026-11", status: "accepted",
      generatedBy: "Laura Petrauskaitė", generatedAt: "2026-11-28T16:05:00.000Z",
      uploadedAt: "2026-12-01T09:12:00.000Z", acceptedAt: "2026-12-02T08:40:00.000Z", receiptNo: "EDS-2026-118834",
      gpmTotal: gpm.totals.gpm, payableTotal: gpm.totals.gpm,
    },
    {
      id: "FIL-SAM-2026-11", kind: "SAM", runId: run.id, period: "2026-11", status: "accepted",
      generatedBy: "Laura Petrauskaitė", generatedAt: "2026-11-28T16:06:00.000Z",
      uploadedAt: "2026-12-01T09:14:00.000Z", acceptedAt: "2026-12-02T08:41:00.000Z", receiptNo: "EDAS-2026-55210",
      insuredTotal: sam.totals.insuredIncome, employeeContribTotal: sam.totals.employeeTotal,
      employerContribTotal: sam.totals.employerTotal,
      payableTotal: round2(sam.totals.employeeTotal + sam.totals.employerTotal),
    },
  ];
}

function seedBank(novRun: PayrollRun): BankSnapshot {
  const gpm = buildGpm313Data(novRun, SEED_EMPLOYEES);
  const sam = buildSamData(novRun, SEED_EMPLOYEES);
  return buildDemoBankData({
    novemberPayouts: novRun.lines.map((l) => {
      const emp = SEED_EMPLOYEES.find((e) => e.id === l.employeeId)!;
      return {
        employeeId: emp.id,
        employeeName: `${emp.firstName} ${emp.lastName}`,
        iban: emp.iban,
        net: l.result.net,
        paymentReference: l.paymentReference,
      };
    }),
    novemberGpm: gpm.totals.gpm,
    novemberSodraPayable: round2(sam.totals.employeeTotal + sam.totals.employerTotal),
    tomasOverpayment: 7.0,
  });
}

function seedAudit(): AuditEntry[] {
  const base: [string, string, string][] = [
    ["System", "RULESET_ACTIVATED", "Tax Rule Register LT-2026 v1.0 activated (VMI / Sodra 2026 published rates)."],
    ["Shervin Fallahdoust", "EMPLOYEE_CREATED", "EMP002 Laura Petrauskaitė created — Finance Lead, €2,800/mo, NPD on written request, pillar II elected."],
    ["Laura Petrauskaitė", "EMPLOYEE_CREATED", "EMP003 Tomas Kazlauskas created — Operations Manager, €1,380/mo, NPD on written request."],
    ["Shervin Fallahdoust", "EMPLOYEE_CREATED", "EMP001 Saeed Sharifzadeh created — Cyber Security Specialist, €30.00/hr × 32 h/week."],
    ["Shervin Fallahdoust", "EMPLOYEE_FLAGGED", "EMP001 flagged Cross-Border — Unresolved (work country Canada). Final payslip issuance held."],
    ["Laura Petrauskaitė", "EMPLOYEE_CREATED", "EMP004 Greta Jankauskaitė created — Office Administrator, €1,153/mo (minimum wage), fixed-term, starts 15 Dec 2026."],
    ["Laura Petrauskaitė", "PAYROLL_RUN_CREATED", "RUN-2026-11 calculated for 2 employees under RuleSet LT-2026 v1.0."],
    ["Shervin Fallahdoust", "PAYROLL_RUN_APPROVED", "RUN-2026-11 approved by Shervin Fallahdoust (created by Laura Petrauskaitė)."],
    ["Laura Petrauskaitė", "PAYROLL_RUN_LOCKED", "RUN-2026-11 locked. Figures are final; corrections require a new adjustment run."],
    ["Laura Petrauskaitė", "FILING_GENERATED", "GPM313 for 2026-11 generated from locked RUN-2026-11. File generated only; not submitted."],
    ["Laura Petrauskaitė", "FILING_GENERATED", "SAM for 2026-11 generated from locked RUN-2026-11. File generated only; not submitted."],
    ["Laura Petrauskaitė", "FILING_ACCEPTED", "GPM313 for 2026-11 accepted — receipt No. EDS-2026-118834 recorded."],
    ["Laura Petrauskaitė", "FILING_ACCEPTED", "SAM for 2026-11 accepted — receipt No. EDAS-2026-55210 recorded."],
    ["Shervin Fallahdoust", "EMPLOYEE_UPDATED", "EMP003 Tomas Kazlauskas salary updated €1,380 → €1,500/mo effective 1 Dec 2026 (contract amendment)."],
    ["Laura Petrauskaitė", "LEAVE_REQUESTED", "LV-2026-001 annual leave requested for EMP002 Laura Petrauskaitė, 21–23 Dec 2026 (3 working days)."],
    ["Shervin Fallahdoust", "LEAVE_APPROVED", "LV-2026-001 (EMP002 Laura Petrauskaitė, annual, 21–23 Dec 2026) approved by Shervin Fallahdoust."],
    ["Saeed Sharifzadeh", "LEAVE_REQUESTED", "LV-2026-002 sick leave requested for EMP001 Saeed Sharifzadeh, 7–8 Dec 2026 (2 working days)."],
    ["Shervin Fallahdoust", "LEAVE_APPROVED", "LV-2026-002 (EMP001 Saeed Sharifzadeh, sick, 7–8 Dec 2026) approved by Shervin Fallahdoust."],
    ["Tomas Kazlauskas", "LEAVE_REQUESTED", "LV-2026-003 annual leave requested for EMP003 Tomas Kazlauskas, 28–31 Dec 2026 (4 working days). Awaiting a decision."],
    ["System", "BANK_SYNC", "Bank demo dataset synced (Revolut-shaped sample data — not a live bank connection). 4 accounts."],
    ["System", "BANK_RECONCILIATION", "November payroll reconciliation: 1 payment matched, 1 amount mismatch (EMP003, +€7.00), 1 unmatched bank debit (PAY-2026-11-EMP005)."],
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
  bank: BankSnapshot;
  bankViews: BankView[];
  readNotificationIds: string[];
}

export interface StoreApi extends StoreState {
  ready: boolean;
  /** True when backed by the real API (production build); demo tooling
   *  (role switcher, demo bank states, reset) is hidden in that mode. */
  production?: boolean;
  login: (userId: string) => void;
  logout: () => void;
  createRun: (period: string, opts?: { offCycle?: boolean }) => PayrollRun;
  updateRunLine: (runId: string, employeeId: string, patch: { hoursWorked?: number; adjustment?: number; adjustmentReason?: string }) => { ok: boolean; error?: string };
  setVarianceNote: (runId: string, employeeId: string, note: string) => void;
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
  setTxCategory: (txId: string, category: string) => void;
  setTxManualMatch: (txId: string, reference: string | undefined) => void;
  refreshBankSync: () => void;
  setBankConnectionStatus: (status: BankSnapshot["connection"]["status"]) => void;
  saveBankView: (name: string, filters: LedgerFilters) => void;
  deleteBankView: (id: string) => void;
  markNotificationsRead: (ids: string[]) => void;
  logAudit: (action: string, detail: string) => void;
  resetDemo: () => void;
}

/** The full demo seed state — used by the production seed command to load
 *  the same dataset into MongoDB (PRODUCTION-SPEC Phase 2 migration). */
export function buildSeedState(): StoreState {
  return initialState();
}

export const StoreCtx = createContext<StoreApi | null>(null);
const STORAGE_KEY = "valida-dashboard-v2";

function initialState(): StoreState {
  const novRun = seedNovemberRun();
  return {
    user: null,
    employees: SEED_EMPLOYEES,
    runs: [novRun],
    filings: seedNovemberFilings(novRun),
    leaveRequests: SEED_LEAVE_REQUESTS,
    audit: seedAudit(),
    bank: seedBank(novRun),
    bankViews: [],
    readNotificationIds: [],
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StoreState>(initialState);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoreState;
        if (parsed && Array.isArray(parsed.employees) && Array.isArray(parsed.audit) && parsed.bank?.accounts) {
          setState({ ...initialState(), ...parsed });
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
    // Audit ids are derived from the state itself — never from a mutable
    // counter. A counter resets whenever the provider remounts (page reload)
    // while localStorage keeps the old entries, which produced duplicate ids
    // (and duplicate React keys, visibly duplicating rows in run history).
    const nextAuditId = (audit: AuditEntry[]): number =>
      audit.reduce((m, a) => Math.max(m, a.id), 0) + 1;
    const pushAudit = (s: StoreState, actor: string, action: string, detail: string): AuditEntry[] => [
      ...s.audit,
      { id: nextAuditId(s.audit), ts: new Date().toISOString(), actor, action, detail },
    ];
    const actor = () => state.user?.name ?? "System";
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
      createRun: (period, opts) => {
        const runId = `RUN-${period}${opts?.offCycle ? "-OC" : ""}`;
        const run: PayrollRun = {
          id: runId,
          period,
          status: "calculated",
          offCycle: opts?.offCycle ?? false,
          createdBy: state.user?.id ?? "system",
          createdByName: state.user?.name ?? "System",
          createdAt: new Date().toISOString(),
          ruleSetId: LT_2026.id,
          varianceNotes: {},
          lines: buildRunLines(period, state.employees),
        };
        setState((s) => ({
          ...s,
          runs: [...s.runs.filter((r) => r.id !== runId), run],
          audit: pushAudit(s, actor(), "PAYROLL_RUN_CREATED", `${runId} calculated for ${run.lines.length} employees under RuleSet ${LT_2026.id} v${LT_2026.version}${run.offCycle ? " (off-cycle)" : ""}.`),
        }));
        return run;
      },
      updateRunLine: (runId, employeeId, patch) => {
        const run = state.runs.find((r) => r.id === runId);
        if (!run) return { ok: false, error: "Run not found." };
        if (run.status !== "calculated") {
          return { ok: false, error: "This run has left the Prepare step — its figures are frozen. Corrections go into a new run." };
        }
        const emp = state.employees.find((e) => e.id === employeeId);
        const line = run.lines.find((l) => l.employeeId === employeeId);
        if (!emp || !line) return { ok: false, error: "Employee is not part of this run." };
        const hours = patch.hoursWorked !== undefined ? patch.hoursWorked : line.hoursWorked;
        const adjustment = patch.adjustment !== undefined ? patch.adjustment : (line.adjustment ?? 0);
        const reason = patch.adjustmentReason !== undefined ? patch.adjustmentReason : line.adjustmentReason;
        if (adjustment !== 0 && !(reason && reason.trim())) {
          return { ok: false, error: "A one-off adjustment needs a reason — it is written to the audit log and shown to the approver." };
        }
        const updated = computeLine(emp, run.period, hours, adjustment, reason, patch.hoursWorked === undefined);
        setState((s) => ({
          ...s,
          runs: s.runs.map((r) => (r.id === runId ? { ...r, lines: r.lines.map((l) => (l.employeeId === employeeId ? updated : l)) } : r)),
          audit: pushAudit(s, actor(), "PAYROLL_LINE_EDITED",
            `${runId} line for ${emp.id} ${emp.firstName} ${emp.lastName} edited by ${actor()}: hours ${hours ?? "—"}, adjustment ${adjustment.toFixed(2)} EUR${reason ? ` (${reason})` : ""} → gross ${updated.result.gross.toFixed(2)}, net ${updated.result.net.toFixed(2)}.`),
        }));
        return { ok: true };
      },
      setVarianceNote: (runId, employeeId, note) => {
        setState((s) => ({
          ...s,
          runs: s.runs.map((r) => (r.id === runId ? { ...r, varianceNotes: { ...r.varianceNotes, [employeeId]: note } } : r)),
        }));
      },
      approveRun: (runId) => {
        const run = state.runs.find((r) => r.id === runId);
        if (!run) return { ok: false, error: "Run not found." };
        if (!state.user) return { ok: false, error: "Not signed in." };
        // FOUR-EYES: the approver must differ from the creator.
        if (run.createdBy === state.user.id) {
          return { ok: false, error: "Four-eyes rule: the person who created this run cannot approve it. Switch to a different approver (e.g. Finance or the Managing Director)." };
        }
        const hash = figuresHash(run);
        setState((s) => ({
          ...s,
          runs: s.runs.map((r) =>
            r.id === runId ? { ...r, status: "approved" as RunStatus, approvedBy: state.user!.id, approvedByName: state.user!.name, figuresHash: hash } : r,
          ),
          audit: pushAudit(s, state.user!.name, "PAYROLL_RUN_APPROVED", `${runId} approved by ${state.user!.name} (created by ${run.createdByName}). Figures hash ${hash} — approval is bound to these figures.`),
        }));
        return { ok: true };
      },
      lockRun: (runId) => {
        setState((s) => ({
          ...s,
          runs: s.runs.map((r) => (r.id === runId ? { ...r, status: "locked" as RunStatus, lockedAt: new Date().toISOString() } : r)),
          audit: pushAudit(s, actor(), "PAYROLL_RUN_LOCKED", `${runId} locked. Figures are final; corrections require a new adjustment run.`),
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
        const actorName = actor();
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
            id: `FIL-GPM313-${run.period}`, kind: "GPM313", runId: run.id, period: run.period, status: "generated",
            generatedBy: actorName, generatedAt: nowIso, gpmTotal: gpm.totals.gpm, payableTotal: gpm.totals.gpm,
          },
          {
            id: `FIL-SAM-${run.period}`, kind: "SAM", runId: run.id, period: run.period, status: "generated",
            generatedBy: actorName, generatedAt: nowIso,
            insuredTotal: sam.totals.insuredIncome, employeeContribTotal: sam.totals.employeeTotal,
            employerContribTotal: sam.totals.employerTotal,
            payableTotal: round2(sam.totals.employeeTotal + sam.totals.employerTotal),
          },
        ];
        setState((s) => {
          let audit = pushAudit(s, actorName, "FILING_GENERATED", `GPM313 for ${run.period} generated from locked ${run.id} — GPM payable ${gpm.totals.gpm.toFixed(2)} EUR. File generated only; not submitted.`);
          audit = [...audit, { id: nextAuditId(audit), ts: nowIso, actor: actorName, action: "FILING_GENERATED", detail: `SAM for ${run.period} generated from locked ${run.id} — Sodra payable ${(sam.totals.employeeTotal + sam.totals.employerTotal).toFixed(2)} EUR (employee ${sam.totals.employeeTotal.toFixed(2)} + employer ${sam.totals.employerTotal.toFixed(2)}). File generated only; not submitted.` }];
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
        const actorName = actor();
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
            s, actorName,
            next === "uploaded" ? "FILING_UPLOADED" : "FILING_ACCEPTED",
            next === "uploaded"
              ? `${filing.kind} for ${filing.period} marked as uploaded to ${filing.kind === "GPM313" ? "EDS (VMI)" : "EDAS (Sodra)"} by ${actorName}. Awaiting the official acceptance receipt.`
              : `${filing.kind} for ${filing.period} accepted — receipt No. ${receiptNo!.trim()} recorded by ${actorName}.`,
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
            s, state.user!.name,
            decision === "approved" ? "LEAVE_APPROVED" : "LEAVE_REJECTED",
            `${req.id} (${emp ? `${emp.id} ${emp.firstName} ${emp.lastName}` : req.employeeId}, ${req.type}, ${req.startDate} to ${req.endDate}) ${decision} by ${state.user!.name}.`,
          ),
        }));
        return { ok: true };
      },
      setTxCategory: (txId, category) => {
        const tx = state.bank.transactions.find((t) => t.id === txId);
        if (!tx || tx.category === category) return;
        setState((s) => ({
          ...s,
          bank: { ...s.bank, transactions: s.bank.transactions.map((t) => (t.id === txId ? { ...t, category } : t)) },
          audit: pushAudit(s, actor(), "BANK_TX_CATEGORISED", `${txId} category changed ${tx.category} → ${category} by ${actor()}.`),
        }));
      },
      setTxManualMatch: (txId, reference) => {
        const tx = state.bank.transactions.find((t) => t.id === txId);
        if (!tx) return;
        setState((s) => ({
          ...s,
          bank: { ...s.bank, transactions: s.bank.transactions.map((t) => (t.id === txId ? { ...t, manualMatchRef: reference } : t)) },
          audit: pushAudit(s, actor(), reference ? "BANK_TX_MATCHED" : "BANK_TX_UNMATCHED",
            reference
              ? `${txId} manually matched to payroll payment ${reference} by ${actor()}.`
              : `${txId} manual match to ${tx.manualMatchRef} removed by ${actor()}.`),
        }));
      },
      refreshBankSync: () => {
        const nowIso = new Date().toISOString();
        setState((s) => ({
          ...s,
          bank: { ...s.bank, connection: { ...s.bank.connection, status: "connected", lastSyncAt: nowIso } },
          audit: pushAudit(s, actor(), "BANK_SYNC", `Bank sync refreshed by ${actor()} — ${s.bank.accounts.length} accounts, ${s.bank.transactions.length} transactions (${s.bank.connection.sourceLabel}).`),
        }));
      },
      setBankConnectionStatus: (status) => {
        setState((s) => ({
          ...s,
          bank: { ...s.bank, connection: { ...s.bank.connection, status } },
          audit: pushAudit(s, actor(), "BANK_STATUS", `Bank connection state set to "${status}" (demo state simulation) by ${actor()}.`),
        }));
      },
      saveBankView: (name, filters) => {
        const view: BankView = { id: `VIEW-${Date.now()}`, name, filters };
        setState((s) => ({
          ...s,
          bankViews: [...s.bankViews, view],
          audit: pushAudit(s, actor(), "BANK_VIEW_SAVED", `Bank saved view "${name}" created by ${actor()}.`),
        }));
      },
      deleteBankView: (id) => {
        setState((s) => ({ ...s, bankViews: s.bankViews.filter((v) => v.id !== id) }));
      },
      markNotificationsRead: (ids) => {
        setState((s) => ({ ...s, readNotificationIds: [...new Set([...s.readNotificationIds, ...ids])] }));
      },
      resetDemo: () => {
        localStorage.removeItem(STORAGE_KEY);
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

/** Expected bank payments for every locked run — the payroll side of
 *  reconciliation. Pay date = last day of the run's period month. */
export function expectedPayments(runs: PayrollRun[], employees: Employee[]): ExpectedPayment[] {
  const out: ExpectedPayment[] = [];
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
