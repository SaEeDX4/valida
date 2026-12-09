import { describe, it, expect } from "vitest";
import {
  workingDaysBetween,
  leaveBalance,
  canDecideLeave,
  decideLeave,
  approvedLeaveInPeriod,
  type LeaveRequest,
} from "./leave";

const req = (over: Partial<LeaveRequest>): LeaveRequest => ({
  id: "LV-2026-100",
  employeeId: "EMP003",
  type: "annual",
  startDate: "2026-12-28",
  endDate: "2026-12-31",
  status: "pending",
  requestedBy: "Tomas Kazlauskas",
  requestedAt: "2026-12-08T11:30:00.000Z",
  ...over,
});

describe("leave — working days", () => {
  it("counts Mon–Fri inclusively", () => {
    expect(workingDaysBetween("2026-12-21", "2026-12-23")).toBe(3); // Mon–Wed
    expect(workingDaysBetween("2026-12-28", "2026-12-31")).toBe(4); // Mon–Thu
    expect(workingDaysBetween("2026-12-07", "2026-12-08")).toBe(2); // Mon–Tue
  });
  it("skips weekends", () => {
    expect(workingDaysBetween("2026-12-26", "2026-12-27")).toBe(0); // Sat–Sun
    expect(workingDaysBetween("2026-12-25", "2026-12-28")).toBe(2); // Fri + Mon
  });
  it("returns 0 for a reversed or invalid range", () => {
    expect(workingDaysBetween("2026-12-31", "2026-12-28")).toBe(0);
    expect(workingDaysBetween("not-a-date", "2026-12-28")).toBe(0);
  });
});

describe("leave — balances", () => {
  const requests: LeaveRequest[] = [
    req({ id: "A", employeeId: "EMP002", startDate: "2026-12-21", endDate: "2026-12-23", status: "approved" }),
    req({ id: "B", employeeId: "EMP002", startDate: "2026-12-28", endDate: "2026-12-31", status: "pending" }),
    req({ id: "C", employeeId: "EMP002", type: "sick", startDate: "2026-12-07", endDate: "2026-12-08", status: "approved" }),
    req({ id: "D", employeeId: "EMP002", startDate: "2027-01-04", endDate: "2027-01-08", status: "approved" }),
    req({ id: "E", employeeId: "EMP003", startDate: "2026-08-03", endDate: "2026-08-07", status: "rejected" }),
  ];
  it("counts only approved annual days of that employee and year as used", () => {
    const bal = leaveBalance("EMP002", requests, 2026);
    expect(bal.entitlement).toBe(20);
    expect(bal.used).toBe(3); // sick leave and other years do not count
    expect(bal.pending).toBe(4);
    expect(bal.remaining).toBe(17); // pending is reported, not deducted
  });
  it("rejected requests count for nothing", () => {
    const bal = leaveBalance("EMP003", requests, 2026);
    expect(bal.used).toBe(0);
    expect(bal.pending).toBe(0);
    expect(bal.remaining).toBe(20);
  });
});

describe("leave — decision rules", () => {
  const pending = req({});
  const manager = { name: "Tomas Kazlauskas", role: "Manager", employeeId: "EMP003" };
  const finance = { name: "Laura Petrauskaitė", role: "Finance", employeeId: "EMP002" };
  const md = { name: "Shervin Fallahdoust", role: "Super Admin" };
  const employee = { name: "Saeed Sharifzadeh", role: "Employee", employeeId: "EMP001" };

  it("a manager-level role can decide another employee's pending request", () => {
    expect(canDecideLeave(finance, pending)).toBe(true);
    expect(canDecideLeave(md, pending)).toBe(true);
  });
  it("nobody can decide their own request", () => {
    expect(canDecideLeave(manager, pending)).toBe(false); // Tomas deciding Tomas
  });
  it("the Employee role can never decide", () => {
    expect(canDecideLeave(employee, pending)).toBe(false);
  });
  it("decided requests are closed", () => {
    expect(canDecideLeave(finance, req({ status: "approved" }))).toBe(false);
    expect(canDecideLeave(finance, req({ status: "rejected" }))).toBe(false);
  });
  it("decideLeave stamps the decision and throws on self-decision", () => {
    const done = decideLeave(pending, finance, "approved", "2026-12-09T10:00:00.000Z");
    expect(done.status).toBe("approved");
    expect(done.decidedBy).toBe("Laura Petrauskaitė");
    expect(done.decidedAt).toBe("2026-12-09T10:00:00.000Z");
    expect(() => decideLeave(pending, manager, "approved", "2026-12-09T10:00:00.000Z")).toThrow();
  });
});

describe("leave — payroll period overlap", () => {
  it("finds approved leave overlapping the run period only", () => {
    const list: LeaveRequest[] = [
      req({ id: "IN", employeeId: "EMP002", startDate: "2026-12-21", endDate: "2026-12-23", status: "approved" }),
      req({ id: "EDGE", employeeId: "EMP003", startDate: "2026-11-30", endDate: "2026-12-01", status: "approved" }),
      req({ id: "PEND", employeeId: "EMP003", status: "pending" }),
      req({ id: "OUT", employeeId: "EMP004", startDate: "2027-01-04", endDate: "2027-01-08", status: "approved" }),
    ];
    const found = approvedLeaveInPeriod(list, "2026-12").map((r) => r.id);
    expect(found).toEqual(["IN", "EDGE"]);
  });
});
