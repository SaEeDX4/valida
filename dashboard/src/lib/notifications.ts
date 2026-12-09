/**
 * Notification centre — derived, never stored (except read state).
 *
 * Azure's rule: long-running and consequential things report to a persistent
 * notification centre, not to toasts. Every item here is computed from the
 * same store state the pages use, deep-links to its surface, and disappears
 * when the underlying condition resolves.
 */

import { daysUntil, nextFilingDeadline } from "./format";
import { filingDeadlineForPeriod } from "./filings";
import { reconcilePayroll, type ReconLine } from "./bank";
import type { StoreState } from "./store";
import { expectedPayments } from "./store";

export interface AppNotification {
  id: string;
  severity: "danger" | "warning" | "info" | "success";
  icon: string;
  title: string;
  detail: string;
  href: string;
}

export function reconExceptions(state: StoreState): ReconLine[] {
  const expected = expectedPayments(state.runs, state.employees);
  return reconcilePayroll(expected, state.bank.transactions).filter(
    (l) => l.status === "amount_mismatch" || l.status === "unmatched_bank" || l.status === "failed_payment",
  );
}

export function deriveNotifications(state: StoreState): AppNotification[] {
  const out: AppNotification[] = [];
  const user = state.user;
  if (!user) return out;
  const isAdmin = user.role !== "Employee";

  // Bank connection states first — money visibility outranks everything.
  if (isAdmin && state.bank.connection.status === "auth-expired") {
    out.push({
      id: "bank-auth-expired", severity: "danger", icon: "bank",
      title: "Bank authorisation expired",
      detail: "Revolut data is stale. An admin must re-authorise the API key in the Revolut API Console.",
      href: "/bank",
    });
  } else if (isAdmin && state.bank.connection.status === "stale") {
    out.push({
      id: "bank-stale", severity: "warning", icon: "bank",
      title: "Bank data may be stale",
      detail: `Showing data as of the last sync. Open the Bank page and refresh.`,
      href: "/bank",
    });
  }

  if (isAdmin) {
    // Runs awaiting this user's approval (four-eyes: not their own runs).
    for (const run of state.runs) {
      if (run.status === "calculated" && run.createdBy !== user.id) {
        out.push({
          id: `run-approval-${run.id}`, severity: "warning", icon: "wallet",
          title: `${run.period} payroll awaits your approval`,
          detail: `Created by ${run.createdByName}. Four-eyes: you can approve it.`,
          href: `/payroll/${run.id}`,
        });
      }
    }
    // Reconciliation exceptions.
    const exceptions = reconExceptions(state);
    if (exceptions.length > 0) {
      out.push({
        id: "bank-exceptions", severity: "warning", icon: "scale",
        title: `${exceptions.length} payroll reconciliation exception${exceptions.length > 1 ? "s" : ""}`,
        detail: "Bank payments and locked payroll runs disagree — review before the next run.",
        href: "/bank",
      });
    }
    // Filing deadlines.
    const deadline = nextFilingDeadline();
    const days = daysUntil(deadline);
    const openPeriods = state.runs.filter(
      (r) => r.status === "locked" && !state.filings.some((f) => f.runId === r.id && f.status === "accepted"),
    );
    if (openPeriods.length > 0 && days <= 40) {
      out.push({
        id: "filing-deadline", severity: days <= 10 ? "danger" : "info", icon: "send",
        title: `GPM313 + SAM due in ${days} days`,
        detail: `${openPeriods.length} locked period${openPeriods.length > 1 ? "s" : ""} without an accepted filing. Deadline ${deadline.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}.`,
        href: "/filings",
      });
    }
    for (const f of state.filings) {
      if (f.status === "generated") {
        out.push({
          id: `filing-generated-${f.id}`, severity: "info", icon: "file",
          title: `${f.kind} ${f.period} generated — not yet submitted`,
          detail: "Generated never means submitted. Upload it in EDS/EDAS and record the receipt.",
          href: "/filings",
        });
      }
    }
  }

  // Leave decisions for anyone who may decide (not their own requests).
  if (user.role !== "Employee" || user.employeeId) {
    const pending = state.leaveRequests.filter(
      (r) => r.status === "pending" && r.employeeId !== user.employeeId,
    );
    if (user.role !== "Employee" && pending.length > 0) {
      out.push({
        id: "leave-pending", severity: "info", icon: "sun",
        title: `${pending.length} leave request${pending.length > 1 ? "s" : ""} awaiting a decision`,
        detail: pending.map((r) => r.id).join(", "),
        href: "/leave",
      });
    }
  }

  // Employee's own leave decisions.
  if (user.employeeId) {
    for (const r of state.leaveRequests) {
      if (r.employeeId === user.employeeId && r.status !== "pending" && r.decidedAt) {
        out.push({
          id: `leave-decided-${r.id}`, severity: r.status === "approved" ? "success" : "danger", icon: "sun",
          title: `Your ${r.type} leave was ${r.status}`,
          detail: `${r.id} · ${r.startDate} → ${r.endDate} · decided by ${r.decidedBy ?? ""}`,
          href: "/leave",
        });
      }
    }
  }

  return out;
}

/** Filing deadline for a specific period (15th of the following month). */
export function periodFilingDeadline(period: string): Date {
  return filingDeadlineForPeriod(period);
}
