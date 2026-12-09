"use client";
import { useState } from "react";
import { useStore } from "@/lib/store";
import {
  LEAVE_TYPE_LABEL,
  workingDaysBetween,
  leaveBalance,
  canDecideLeave,
  type LeaveType,
} from "@/lib/leave";
import { fmtDate } from "@/lib/format";
import { Card, PageHeader, Pill, StatusPill, PrimaryButton, GhostButton, Icon, Avatar } from "@/components/ui";
import { useToast } from "@/components/Toast";

const inputCls =
  "w-full rounded-xl bg-[#05070A] px-3.5 py-2.5 text-sm text-[#F4F7FA] ring-1 ring-[#BED2E6]/20 placeholder:text-[#7E8997] focus:outline-none focus:ring-2 focus:ring-[#087EF7]";
const labelCls = "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]";

export default function LeavePage() {
  const { user, employees, leaveRequests, createLeaveRequest, decideLeaveRequest } = useStore();
  const toast = useToast();
  const [formKey, setFormKey] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");

  const isEmployee = user?.role === "Employee";
  const visibleEmployees = isEmployee ? employees.filter((e) => e.id === user?.employeeId) : employees;
  const visibleRequests = leaveRequests.filter((r) =>
    visibleEmployees.some((e) => e.id === r.employeeId) && (!statusFilter || r.status === statusFilter));
  const year = new Date().getFullYear();

  const empName = (id: string) => {
    const e = employees.find((x) => x.id === id);
    return e ? `${e.firstName} ${e.lastName}` : id;
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = createLeaveRequest({
      employeeId: String(fd.get("employeeId") ?? ""),
      type: String(fd.get("type")) as LeaveType,
      startDate: String(fd.get("startDate") ?? ""),
      endDate: String(fd.get("endDate") ?? ""),
      note: String(fd.get("note") ?? ""),
    });
    if (!res.ok) toast.show(res.error ?? "Request failed.");
    else {
      toast.show(`Request ${res.request?.id} created and sent for a manager decision. Every step is written to the audit log.`);
      setFormKey((k) => k + 1);
    }
  };

  const decide = (id: string, decision: "approved" | "rejected") => {
    const res = decideLeaveRequest(id, decision);
    if (!res.ok) toast.show(res.error ?? "Decision failed.");
    else toast.show(`Request ${id} ${decision}. Recorded in the audit log.`);
  };

  return (
    <div>
      <PageHeader
        title="Leave"
        sub={isEmployee
          ? "Your leave balances and requests. Requests are decided by a manager or the MD — never by the person who asked."
          : "Balances, requests and approvals for the whole team. A request can only be decided by a manager-level role who is not the requesting employee."}
      />

      <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-[#087EF7]/8 px-4 py-3.5 text-[12.5px] leading-relaxed text-[#B6C0CC] ring-1 ring-[#087EF7]/20">
        <Icon name="scale" size={15} className="mt-0.5 shrink-0 text-[#66B3FF]" />
        <span>
          <b className="text-[#F4F7FA]">Pay note:</b> approved leave is shown on the employee record and noted on the next
          payroll run — in this phase it does <b className="text-[#F4F7FA]">not</b> change pay automatically. Leave-pay
          calculation arrives in a later phase and is never applied silently.
        </span>
      </div>

      {/* Balances */}
      <div className={`grid gap-4 ${isEmployee ? "max-w-xl" : "sm:grid-cols-2 xl:grid-cols-4"}`}>
        {visibleEmployees.map((emp) => {
          const bal = leaveBalance(emp.id, leaveRequests, year);
          const pct = Math.max(0, Math.min(100, Math.round((bal.remaining / bal.entitlement) * 100)));
          return (
            <Card key={emp.id} className="p-5">
              <div className="flex items-center gap-3">
                <Avatar name={`${emp.firstName} ${emp.lastName}`} idx={employees.indexOf(emp)} size={38} />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#F4F7FA]">{emp.firstName} {emp.lastName}</div>
                  <div className="text-[11.5px] text-[#7E8997]">Annual leave · {year}</div>
                </div>
              </div>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-[26px] font-semibold leading-none text-[#F4F7FA]">{bal.remaining}</span>
                <span className="text-[12.5px] text-[#7E8997]">of {bal.entitlement} working days left</span>
              </div>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#BED2E6]/6">
                <div className="h-full rounded-full bg-gradient-to-r from-[#39C993] to-[#66B3FF]" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-2.5 flex gap-4 text-[12px] text-[#B6C0CC]">
                <span>Used: <b className="text-[#F4F7FA]">{bal.used}</b></span>
                <span>Pending: <b className="text-[#E8B34D]">{bal.pending}</b></span>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        {/* New request */}
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-[#F4F7FA]">New leave request</h2>
          <p className="mt-0.5 text-[12.5px] text-[#7E8997]">
            {isEmployee ? "The request goes to a manager — you cannot approve your own." : "Admins can file on behalf of an employee; the decision rule is unchanged."}
          </p>
          <form key={formKey} onSubmit={submit} className="mt-4 space-y-3.5">
            {isEmployee ? (
              <input type="hidden" name="employeeId" value={user?.employeeId ?? ""} />
            ) : (
              <div>
                <label className={labelCls} htmlFor="lv-employee">Employee</label>
                <select id="lv-employee" name="employeeId" className={inputCls} defaultValue={employees[0]?.id}>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>{e.firstName} {e.lastName} — {e.title}</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className={labelCls} htmlFor="lv-type">Type</label>
              <select id="lv-type" name="type" className={inputCls} defaultValue="annual">
                <option value="annual">Annual leave</option>
                <option value="sick">Sick leave</option>
                <option value="unpaid">Unpaid leave</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls} htmlFor="lv-start">From</label>
                <input id="lv-start" name="startDate" type="date" required className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="lv-end">To</label>
                <input id="lv-end" name="endDate" type="date" required className={inputCls} />
              </div>
            </div>
            <div>
              <label className={labelCls} htmlFor="lv-note">Note (optional)</label>
              <input id="lv-note" name="note" type="text" placeholder="Reason or context for the approver" className={inputCls} />
            </div>
            <PrimaryButton className="w-full justify-center">
              <Icon name="send" size={15} /> Submit request
            </PrimaryButton>
          </form>
        </Card>

        {/* Requests */}
        <Card className="p-5 xl:col-span-2">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-semibold text-[#F4F7FA]">Requests</h2>
            <div className="ml-auto flex gap-1.5" role="group" aria-label="Status filter">
              {([["", "All"], ["pending", "Pending"], ["approved", "Approved"], ["rejected", "Rejected"]] as const).map(([v, l]) => (
                <button key={l} onClick={() => setStatusFilter(v)}
                  className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ring-1 ring-inset transition ${statusFilter === v ? "bg-[#087EF7]/20 text-[#F4F7FA] ring-[#087EF7]/40" : "bg-[#0E151D] text-[#B6C0CC] ring-[#BED2E6]/15 hover:text-[#F4F7FA]"}`}>{l}</button>
              ))}
            </div>
          </div>
          {visibleRequests.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#7E8997]">No leave requests yet.</p>
          ) : (
            <div className="divide-y divide-[#BED2E6]/10">
              {[...visibleRequests].reverse().map((r) => {
                const days = workingDaysBetween(r.startDate, r.endDate);
                const mine = user?.employeeId === r.employeeId;
                const canDecide = user ? canDecideLeave({ name: user.name, role: user.role, employeeId: user.employeeId }, r) : false;
                return (
                  <div key={r.id} className="py-3.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <Avatar name={empName(r.employeeId)} idx={employees.findIndex((e) => e.id === r.employeeId)} size={36} />
                      <div className="min-w-[170px] flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#F4F7FA]">{mine && isEmployee ? "You" : empName(r.employeeId)}</span>
                          <Pill tone={r.type === "annual" ? "blue" : r.type === "sick" ? "amber" : "slate"}>{LEAVE_TYPE_LABEL[r.type]}</Pill>
                          <span className="font-mono text-[11px] text-[#7E8997]">{r.id}</span>
                        </div>
                        <div className="mt-0.5 text-[12.5px] text-[#B6C0CC]">
                          {fmtDate(r.startDate)} → {fmtDate(r.endDate)} · {days} working day{days === 1 ? "" : "s"}
                          {r.note && <> · “{r.note}”</>}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-[#7E8997]">
                          Requested by {r.requestedBy}
                          {r.decidedBy && <> · Decided by {r.decidedBy}</>}
                        </div>
                      </div>
                      <StatusPill status={r.status} />
                    </div>
                    {r.status === "pending" && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-[48px]">
                        {canDecide ? (
                          <>
                            <PrimaryButton onClick={() => decide(r.id, "approved")}><Icon name="check" size={15} /> Approve</PrimaryButton>
                            <GhostButton onClick={() => decide(r.id, "rejected")}>Reject</GhostButton>
                          </>
                        ) : (
                          <span className="text-[12.5px] text-[#7E8997]">
                            {mine
                              ? "Waiting for a manager decision — you cannot decide your own request."
                              : "Waiting for a manager-level decision (not the requesting employee)."}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
