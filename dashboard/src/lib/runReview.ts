/**
 * Payroll run review logic — the Rippling discipline, as pure functions.
 *
 * A run is reviewed against the previous run: every changed figure is
 * surfaced, material changes are flagged, and a flagged line cannot be
 * approved without a written note (stored on the run, shown to the
 * approver). Funding is a derived state: an approved run is "funded" when
 * the EUR bank balances cover its net total.
 */

import { round2 } from "./payroll/engine";
import { approvedLeaveInPeriod, workingDaysBetween } from "./leave";
import type { BankSnapshot } from "./bank";
import type { Employee, LeaveRequest, PayrollRun } from "./store";
import { runTotals } from "./store";

export const VARIANCE_THRESHOLD = 0.05; // ±5% on gross

export type VarianceKind = "new" | "removed" | "variance" | "held";

export interface VarianceFlag {
  employeeId: string;
  kind: VarianceKind;
  /** Human reason, e.g. "Gross +8.7% vs November 2026". */
  reason: string;
  prevGross?: number;
  gross?: number;
  pct?: number;
}

export function previousRun(runs: PayrollRun[], run: PayrollRun): PayrollRun | undefined {
  return runs
    .filter((r) => r.id !== run.id && r.period < run.period && r.status === "locked")
    .sort((a, b) => b.period.localeCompare(a.period))[0];
}

export function computeVariances(run: PayrollRun, prev: PayrollRun | undefined, employees: Employee[]): VarianceFlag[] {
  const flags: VarianceFlag[] = [];
  const empById = (id: string) => employees.find((e) => e.id === id);
  for (const line of run.lines) {
    const emp = empById(line.employeeId);
    if (emp?.status === "cross-border-unresolved") {
      flags.push({
        employeeId: line.employeeId, kind: "held",
        reason: "Payslip held — cross-border regime unresolved; figures are illustrative until management confirms the regime.",
        gross: line.result.gross,
      });
    }
    const prevLine = prev?.lines.find((l) => l.employeeId === line.employeeId);
    if (prev && !prevLine) {
      flags.push({
        employeeId: line.employeeId, kind: "new",
        reason: `New in this run${emp ? ` — started ${emp.startDate}` : ""}; no previous-run figure to compare.`,
        gross: line.result.gross,
      });
    } else if (prev && prevLine && prevLine.result.gross > 0) {
      const pct = (line.result.gross - prevLine.result.gross) / prevLine.result.gross;
      if (Math.abs(pct) >= VARIANCE_THRESHOLD) {
        flags.push({
          employeeId: line.employeeId, kind: "variance",
          reason: `Gross ${pct >= 0 ? "+" : ""}${(pct * 100).toFixed(1)}% vs the previous run (${prevLine.result.gross.toFixed(2)} → ${line.result.gross.toFixed(2)}).`,
          prevGross: prevLine.result.gross, gross: line.result.gross, pct,
        });
      }
    }
  }
  if (prev) {
    for (const prevLine of prev.lines) {
      if (!run.lines.some((l) => l.employeeId === prevLine.employeeId)) {
        flags.push({
          employeeId: prevLine.employeeId, kind: "removed",
          reason: "In the previous run but not in this one — confirm this is a leaver or an intentional exclusion.",
          prevGross: prevLine.result.gross,
        });
      }
    }
  }
  return flags;
}

/** Flags that still lack the mandatory note. */
export function unexplainedFlags(run: PayrollRun, flags: VarianceFlag[]): VarianceFlag[] {
  const notes = run.varianceNotes ?? {};
  return flags.filter((f) => !(notes[f.employeeId] ?? "").trim());
}

export interface ChangeEntry {
  kind: "joiner" | "leaver" | "gross" | "leave" | "adjustment" | "first";
  employeeId?: string;
  text: string;
  source: string;
}

export function changeLog(
  run: PayrollRun,
  prev: PayrollRun | undefined,
  employees: Employee[],
  leaveRequests: LeaveRequest[],
): ChangeEntry[] {
  const out: ChangeEntry[] = [];
  const empById = (id: string) => employees.find((e) => e.id === id);
  const name = (id: string) => { const e = empById(id); return e ? `${e.firstName} ${e.lastName}` : id; };

  if (!prev) {
    out.push({ kind: "first", text: "No previous locked run — this run is the baseline for future comparisons.", source: "System" });
  } else {
    for (const line of run.lines) {
      const prevLine = prev.lines.find((l) => l.employeeId === line.employeeId);
      if (!prevLine) {
        const emp = empById(line.employeeId);
        out.push({ kind: "joiner", employeeId: line.employeeId, text: `New joiner: ${name(line.employeeId)}${emp ? ` (started ${emp.startDate})` : ""} — first appears in this run.`, source: "Employee record" });
      } else {
        const prevBase = round2(prevLine.result.gross - (prevLine.adjustment ?? 0));
        const base = round2(line.result.gross - (line.adjustment ?? 0));
        if (prevBase !== base) {
          out.push({ kind: "gross", employeeId: line.employeeId, text: `Contract gross changed for ${name(line.employeeId)}: ${prevBase.toFixed(2)} → ${base.toFixed(2)}.`, source: "Employee record / contract amendment" });
        }
      }
    }
    for (const prevLine of prev.lines) {
      if (!run.lines.some((l) => l.employeeId === prevLine.employeeId)) {
        out.push({ kind: "leaver", employeeId: prevLine.employeeId, text: `Not in this run: ${name(prevLine.employeeId)} (was in ${prev.period}).`, source: "Employee record" });
      }
    }
  }
  for (const line of run.lines) {
    if ((line.adjustment ?? 0) !== 0) {
      out.push({ kind: "adjustment", employeeId: line.employeeId, text: `One-off adjustment for ${name(line.employeeId)}: ${(line.adjustment ?? 0) >= 0 ? "+" : ""}${(line.adjustment ?? 0).toFixed(2)} — ${line.adjustmentReason ?? "no reason recorded"}.`, source: "Run preparation" });
    }
  }
  for (const req of approvedLeaveInPeriod(leaveRequests, run.period)) {
    out.push({ kind: "leave", employeeId: req.employeeId, text: `Approved ${req.type} leave in this period: ${name(req.employeeId)}, ${req.startDate} → ${req.endDate} (${workingDaysBetween(req.startDate, req.endDate)} working days). Noted only — pay unchanged in this phase.`, source: `Leave ${req.id}` });
  }
  return out;
}

/* --------------------------------- funding -------------------------------- */

export interface FundingState {
  eurBalance: number;
  payrollAccountBalance: number;
  netDue: number;
  sufficient: boolean;
  shortfall: number;
}

export function fundingState(run: PayrollRun, bank: BankSnapshot): FundingState {
  const eurBalance = round2(bank.accounts.filter((a) => a.currency === "EUR").reduce((a, x) => a + x.balance, 0));
  const payrollAccountBalance = bank.accounts.find((a) => a.id === "ACC-EUR-PAY")?.balance ?? 0;
  const netDue = runTotals(run).net;
  return {
    eurBalance,
    payrollAccountBalance,
    netDue,
    sufficient: eurBalance >= netDue,
    shortfall: round2(Math.max(0, netDue - eurBalance)),
  };
}

/** Plain-language lifecycle label (Deel pattern). */
export function lifecycleLabel(run: PayrollRun, bank: BankSnapshot): { label: string; tone: "blue" | "amber" | "green" | "navy" } {
  switch (run.status) {
    case "calculated": return { label: "In review", tone: "blue" };
    case "approved": {
      const f = fundingState(run, bank);
      return f.sufficient
        ? { label: "Approved — funded", tone: "green" }
        : { label: "Awaiting funding", tone: "amber" };
    }
    case "locked": return { label: "Locked", tone: "navy" };
  }
}
