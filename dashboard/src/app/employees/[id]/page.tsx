"use client";
import { use, useEffect } from "react";
import Link from "next/link";
import { useStore, grossForEmployee } from "@/lib/store";
import { calculateMonthlyPayroll, averageMonthlyHours } from "@/lib/payroll/engine";
import { LT_2026 } from "@/lib/payroll/rules";
import { leaveBalance, workingDaysBetween, LEAVE_TYPE_LABEL } from "@/lib/leave";
import { eur, maskIban, fmtDate } from "@/lib/format";
import { Card, PageHeader, StatusPill, Avatar, Pill, Icon, Restricted } from "@/components/ui";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">{label}</span>
      <span className="text-right text-sm font-medium text-[#F4F7FA]">{children}</span>
    </div>
  );
}

export default function EmployeeDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { employees, logAudit, user, leaveRequests } = useStore();
  const emp = employees.find((e) => e.id === id);

  useEffect(() => {
    if (emp && !(user?.role === "Employee" && user.employeeId !== id))
      logAudit("EMPLOYEE_VIEWED", `Employee record ${emp.id} (${emp.firstName} ${emp.lastName}) viewed.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Self-service: an employee may open only their own record.
  if (user?.role === "Employee" && user.employeeId !== id) return <Restricted what="This employee record" />;

  if (!emp) {
    return (
      <Card className="p-10 text-center">
        <p className="font-semibold text-[#F4F7FA]">Employee not found</p>
        <Link href="/employees" className="mt-2 inline-block text-sm font-semibold text-[#66B3FF] hover:underline">← Back to employees</Link>
      </Card>
    );
  }

  const { gross, hours } = grossForEmployee(emp);
  const r = calculateMonthlyPayroll(
    { grossMonthly: gross, npdRequested: emp.npdRequested, pillarII: emp.pillarII, contractType: emp.contractType },
    LT_2026,
  );
  const idx = employees.indexOf(emp);

  return (
    <div>
      <Link href="/employees" className="mb-4 inline-block text-[13px] font-semibold text-[#66B3FF] hover:underline">← All employees</Link>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <Avatar name={`${emp.firstName} ${emp.lastName}`} idx={idx} size={60} />
        <div className="flex-1">
          <h1 className="text-[26px] font-semibold tracking-tight text-[#F4F7FA]">{emp.firstName} {emp.lastName}</h1>
          <p className="text-sm text-[#B6C0CC]">{emp.title} · {emp.department} · {emp.id}</p>
        </div>
        <StatusPill status={emp.status} />
      </div>

      {emp.status === "cross-border-unresolved" && (
        <div className="mb-4 flex items-start gap-3 rounded-2xl bg-[#E8B34D]/10 px-5 py-4 text-sm leading-relaxed text-[#E8B34D] ring-1 ring-[#E8B34D]/25">
          <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-[#E8B34D]" />
          <span>
            <b>Cross-Border — Unresolved.</b> This employee works from {emp.workCountry}. The standard Lithuanian calculation below is
            <b> illustrative only</b> — a final payslip must not be issued until management confirms the applicable tax residency and
            social-security regime (Canada–Lithuania treaties). The system will never silently apply the wrong regime.
          </span>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-3">
          <h2 className="mb-2 text-[15px] font-semibold text-[#F4F7FA]">Contract & pay</h2>
          <div className="divide-y divide-[#BED2E6]/10">
            <Row label="Contract type">{emp.contractType === "indefinite" ? "Indefinite (neterminuota)" : "Fixed-term (terminuota)"}</Row>
            <Row label="Start date">{fmtDate(emp.startDate)}</Row>
            <Row label="Pay basis">
              {emp.payType === "hourly"
                ? <>{eur(emp.hourlyRate ?? 0)}/hour · {emp.hoursPerWeek} h/week · avg {hours} h/month</>
                : <>{eur(emp.monthlySalary ?? 0)} / month</>}
            </Row>
            <Row label="NPD (tax-free allowance)">{emp.npdRequested ? "Applied — written request on file" : "Not applied (no written request)"}</Row>
            <Row label="Pillar II pension">{emp.pillarII ? "Elected (+3.00% employee Sodra)" : "Not elected"}</Row>
            <Row label="Tax residency">{emp.taxResidency}</Row>
            <Row label="Work country">{emp.workCountry}</Row>
            <Row label="Email">{emp.email}</Row>
            <Row label="IBAN (masked)"><span className="font-mono text-[13px]">{maskIban(emp.iban)}</span></Row>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#16212D] px-3.5 py-2.5 text-[12px] text-[#B6C0CC] ring-1 ring-[#BED2E6]/8">
            <Icon name="shield" size={14} className="shrink-0 text-[#087EF7]" />
            Changing salary or IBAN requires a second approver (four-eyes) and is written to the audit log with before/after values.
          </div>
        </Card>

        <Card className="relative overflow-hidden p-5 lg:col-span-2">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#087EF7] to-[#66B3FF]" />
          <h2 className="text-[15px] font-semibold text-[#F4F7FA]">Monthly calculation</h2>
          <p className="mt-0.5 text-[12px] text-[#7E8997]">Live from the LT-2026 engine · RuleSet v{LT_2026.version}</p>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-[#B6C0CC]">Gross</span><b className="text-[#F4F7FA]">{eur(r.gross)}</b></div>
            <div className="flex justify-between"><span className="text-[#B6C0CC]">NPD applied</span><span>{r.npd ? `− ${eur(r.npd)}` : "—"}</span></div>
            <div className="flex justify-between"><span className="text-[#B6C0CC]">GPM income tax</span><span>− {eur(r.gpm)}</span></div>
            <div className="flex justify-between"><span className="text-[#B6C0CC]">Sodra — employee (19.5%{emp.pillarII ? " + 3%" : ""})</span><span>− {eur(r.sodraEmployee)}</span></div>
            <div className="flex justify-between border-t border-dashed border-[#BED2E6]/15 pt-2.5"><span className="font-semibold text-[#B6C0CC]">Net pay</span><b className="text-[17px] text-[#087EF7]">{eur(r.net)}</b></div>
            <div className="flex justify-between pt-1 text-[13px]"><span className="text-[#7E8997]">Sodra — employer ({(r.employerRate * 100).toFixed(2)}%)</span><span className="text-[#B6C0CC]">{eur(r.employerSodra)}</span></div>
            <div className="flex justify-between text-[13px]"><span className="text-[#7E8997]">Total cost to Valida</span><span className="font-semibold text-[#B6C0CC]">{eur(r.totalEmployerCost)}</span></div>
          </div>
          <Link href="/payslips" className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#66B3FF] hover:underline">
            View payslips <Icon name="arrow" size={14} />
          </Link>
          {emp.payType === "hourly" && (
            <p className="mt-3 text-[11.5px] leading-relaxed text-[#7E8997]">
              Average month = {emp.hoursPerWeek} h/week × 52 ÷ 12 = {averageMonthlyHours(emp.hoursPerWeek ?? 0)} h. Actual months use recorded timesheet hours.
            </p>
          )}
        </Card>
      </div>

      {/* Leave */}
      {(() => {
        const year = new Date().getFullYear();
        const bal = leaveBalance(emp.id, leaveRequests, year);
        const mine = leaveRequests.filter((r) => r.employeeId === emp.id);
        return (
          <Card className="mt-4 p-5">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Icon name="sun" size={16} className="text-[#66B3FF]" />
              <h2 className="text-[15px] font-semibold text-[#F4F7FA]">Leave</h2>
              <span className="text-[12.5px] text-[#7E8997]">
                Annual balance {year}: <b className="text-[#F4F7FA]">{bal.remaining} of {bal.entitlement} days left</b> · used {bal.used} · pending {bal.pending}
              </span>
              <Link href="/leave" className="ml-auto text-[13px] font-semibold text-[#66B3FF] hover:underline">Open leave page →</Link>
            </div>
            {mine.length === 0 ? (
              <p className="py-2 text-sm text-[#7E8997]">No leave requests recorded for this employee.</p>
            ) : (
              <div className="divide-y divide-[#BED2E6]/10">
                {[...mine].reverse().map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center gap-3 py-2.5 text-[13px]">
                    <Pill tone={r.type === "annual" ? "blue" : r.type === "sick" ? "amber" : "slate"}>{LEAVE_TYPE_LABEL[r.type]}</Pill>
                    <span className="text-[#B6C0CC]">{fmtDate(r.startDate)} → {fmtDate(r.endDate)} · {workingDaysBetween(r.startDate, r.endDate)} working days</span>
                    {r.type === "annual" && r.status === "approved" && (
                      <span className="text-[#7E8997]">Noted on the payroll run for this period — pay unchanged in this phase.</span>
                    )}
                    <span className="ml-auto"><StatusPill status={r.status} /></span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        );
      })()}
    </div>
  );
}
