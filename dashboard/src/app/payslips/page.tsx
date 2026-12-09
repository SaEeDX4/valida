"use client";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { eur, periodLabel, payslipId } from "@/lib/format";
import { Card, PageHeader, Pill, Icon, Avatar } from "@/components/ui";

export default function PayslipsPage() {
  const { runs, employees, user } = useStore();
  const issued = runs.filter((r) => r.status === "approved" || r.status === "locked");

  // Employee self-service: only own payslips.
  const visibleEmployees = user?.role === "Employee"
    ? employees.filter((e) => e.id === user.employeeId)
    : employees;

  return (
    <div>
      <PageHeader title="Payslips"
        sub={user?.role === "Employee"
          ? "Your payslips. Only you and authorised payroll roles can see these — every view is recorded in the audit log."
          : "Issued payslips from approved and locked runs. Opening a payslip records the view in the audit log."} />

      {issued.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#087EF7]/8 text-[#087EF7]">
            <Icon name="file" size={26} />
          </div>
          <h2 className="text-lg font-semibold text-[#F4F7FA]">No payslips issued yet</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[#B6C0CC]">
            Payslips appear here as soon as a payroll run is approved. Create a run, have a second person approve it, and each employee's payslip is generated automatically.
          </p>
          <Link href="/payroll" className="mt-4 inline-block text-sm font-semibold text-[#66B3FF] hover:underline">Go to payroll runs →</Link>
        </Card>
      ) : (
        <div className="space-y-3">
          {issued.map((run) =>
            run.lines
              .filter((l) => visibleEmployees.some((e) => e.id === l.employeeId))
              .map((line) => {
                const emp = employees.find((e) => e.id === line.employeeId);
                if (!emp) return null;
                const held = emp.status === "cross-border-unresolved";
                return (
                  <Link key={`${run.id}-${line.employeeId}`} href={`/payslips/${payslipId(run.period, line.employeeId)}`} className="block">
                    <Card className="group flex flex-wrap items-center gap-4 p-4.5 px-5 py-4 transition hover:-translate-y-[1px] hover:shadow-[0_16px_36px_-16px_rgba(0,0,0,0.3)]">
                      <Avatar name={`${emp.firstName} ${emp.lastName}`} idx={employees.indexOf(emp)} size={40} />
                      <div className="min-w-[180px] flex-1">
                        <div className="font-semibold text-[#F4F7FA] group-hover:underline">{emp.firstName} {emp.lastName}</div>
                        <div className="text-[12px] text-[#7E8997]">{payslipId(run.period, line.employeeId)} · {periodLabel(run.period)} · RuleSet {run.ruleSetId}</div>
                      </div>
                      {held
                        ? <Pill tone="amber"><Icon name="alert" size={12} />Held — Cross-Border Unresolved</Pill>
                        : run.status === "locked" ? <Pill tone="green">Issued</Pill> : <Pill tone="blue">Approved — pending lock</Pill>}
                      <div className="text-right">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Net pay</div>
                        <div className="font-semibold text-[#F4F7FA]">{eur(line.result.net)}</div>
                      </div>
                      <Icon name="arrow" size={17} className="text-[#B6C0CC] transition group-hover:translate-x-0.5 group-hover:text-[#087EF7]" />
                    </Card>
                  </Link>
                );
              }),
          )}
        </div>
      )}
    </div>
  );
}
