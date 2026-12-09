/**
 * Leave management — pure domain logic, no I/O, no framework.
 *
 * Phase 2 scope (per the approved plan): requests, balances and approvals.
 * Approved leave is NOTED on payroll runs and employee records — it does
 * NOT change pay automatically in this phase. Leave-pay calculation is a
 * later phase and must never be implied by this module.
 */

export type LeaveType = "annual" | "sick" | "unpaid";
export type LeaveStatus = "pending" | "approved" | "rejected";

export interface LeaveRequest {
  id: string;
  employeeId: string;
  type: LeaveType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  note?: string;
  status: LeaveStatus;
  requestedBy: string; // display name of the person who created the request
  requestedAt: string; // ISO datetime
  decidedBy?: string;
  decidedAt?: string;
}

/** Statutory minimum annual leave in Lithuania: 20 working days per year. */
export const ANNUAL_LEAVE_ENTITLEMENT_DAYS = 20;

export const LEAVE_TYPE_LABEL: Record<LeaveType, string> = {
  annual: "Annual leave",
  sick: "Sick leave",
  unpaid: "Unpaid leave",
};

/** Inclusive count of working days (Mon–Fri) between two ISO dates. 0 if reversed. */
export function workingDaysBetween(startIso: string, endIso: string): number {
  const start = new Date(startIso + "T00:00:00");
  const end = new Date(endIso + "T00:00:00");
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return 0;
  let days = 0;
  const d = new Date(start);
  while (d <= end) {
    const dow = d.getDay();
    if (dow !== 0 && dow !== 6) days++;
    d.setDate(d.getDate() + 1);
  }
  return days;
}

export interface LeaveBalance {
  entitlement: number;
  /** Approved annual-leave working days in the year. */
  used: number;
  /** Pending annual-leave working days in the year (not yet decided). */
  pending: number;
  /** entitlement − used. Pending days are reported separately, not deducted. */
  remaining: number;
}

export function leaveBalance(employeeId: string, requests: LeaveRequest[], year: number): LeaveBalance {
  let used = 0;
  let pending = 0;
  for (const r of requests) {
    if (r.employeeId !== employeeId || r.type !== "annual") continue;
    if (Number(r.startDate.slice(0, 4)) !== year) continue;
    const days = workingDaysBetween(r.startDate, r.endDate);
    if (r.status === "approved") used += days;
    else if (r.status === "pending") pending += days;
  }
  return {
    entitlement: ANNUAL_LEAVE_ENTITLEMENT_DAYS,
    used,
    pending,
    remaining: ANNUAL_LEAVE_ENTITLEMENT_DAYS - used,
  };
}

export interface LeaveDecider {
  name: string;
  role: string;
  employeeId?: string;
}

const DECIDER_ROLES = ["Super Admin", "Finance", "Manager"];

/**
 * Who may approve/reject a request: a manager-level role, never the
 * request's own employee (no self-approval), and only while it is pending.
 */
export function canDecideLeave(decider: LeaveDecider, request: LeaveRequest): boolean {
  if (request.status !== "pending") return false;
  if (!DECIDER_ROLES.includes(decider.role)) return false;
  if (decider.employeeId && decider.employeeId === request.employeeId) return false;
  return true;
}

export function decideLeave(
  request: LeaveRequest,
  decider: LeaveDecider,
  decision: "approved" | "rejected",
  atIso: string,
): LeaveRequest {
  if (!canDecideLeave(decider, request)) {
    throw new Error(
      "This request cannot be decided by this user: it must be pending, decided by a manager-level role, and never by the requesting employee.",
    );
  }
  return { ...request, status: decision, decidedBy: decider.name, decidedAt: atIso };
}

/** Approved leave overlapping a YYYY-MM period (for payroll-run notes). */
export function approvedLeaveInPeriod(requests: LeaveRequest[], period: string): LeaveRequest[] {
  const [y, m] = period.split("-").map(Number);
  const start = `${period}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const end = `${period}-${String(lastDay).padStart(2, "0")}`;
  return requests.filter(
    (r) => r.status === "approved" && r.startDate <= end && r.endDate >= start,
  );
}
