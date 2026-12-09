"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { eur, periodLabel, payslipId } from "@/lib/format";
import { Card, PageHeader, Pill, Icon, Avatar, EmptyState, TH, THR, TD, TDR, ROW, INPUT } from "@/components/ui";

export default function PayslipsPage() {
  const { runs, employees, user } = useStore();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("");

  const issued = runs.filter((r) => r.status === "approved" || r.status === "locked");
  const visibleEmployees = user?.role === "Employee"
    ? employees.filter((e) => e.id === user.employeeId)
    : employees;

  const periods = useMemo(() => [...new Set(issued.map((r) => r.period))].sort().reverse(), [issued]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return issued
      .filter((r) => !period || r.period === period)
      .flatMap((run) => run.lines
        .filter((l) => visibleEmployees.some((e) => e.id === l.employeeId))
        .map((line) => {
          const emp = employees.find((e) => e.id === line.employeeId);
          return emp ? { run, line, emp } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null))
      .filter(({ emp, run }) => !q || `${emp.firstName} ${emp.lastName} ${payslipId(run.period, emp.id)}`.toLowerCase().includes(q))
      .sort((a, b) => b.run.period.localeCompare(a.run.period) || a.emp.lastName.localeCompare(b.emp.lastName));
  }, [issued, period, search, employees, visibleEmployees]);

  return (
    <div>
      <PageHeader title="Payslips"
        sub={user?.role === "Employee"
          ? "Your payslips. Only you and authorised payroll roles can see these — every view is recorded in the audit log."
          : "Issued payslips from approved and locked runs. Opening a payslip records the view in the audit log."} />

      {issued.length === 0 ? (
        <Card className="p-2">
          <EmptyState icon="file" title="No payslips issued yet"
            body="Payslips appear here as soon as a payroll run is approved. Create a run, have a second person approve it, and each employee's payslip is generated automatically."
            action={<Link href="/payroll" className="rounded-lg bg-[#087EF7] px-3.5 py-2 text-[12.5px] font-semibold text-[#F4F7FA]">Go to payroll runs</Link>} />
        </Card>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="relative w-full max-w-[280px]">
              <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7E8997]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search employee or payslip No.…"
                className={`${INPUT} pl-9`} aria-label="Search payslips" />
            </div>
            <select value={period} onChange={(e) => setPeriod(e.target.value)} className="rounded-full bg-[#0E151D] px-3 py-2 text-[12px] font-semibold text-[#B6C0CC] ring-1 ring-[#BED2E6]/15" aria-label="Period filter">
              <option value="">All periods</option>
              {periods.map((p) => <option key={p} value={p}>{periodLabel(p)}</option>)}
            </select>
            <span className="text-[12px] text-[#7E8997]">{rows.length} payslip{rows.length === 1 ? "" : "s"}</span>
          </div>

          <Card className="overflow-hidden">
            <div className="nice-scroll overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead className="sticky top-0 z-10 bg-[#16212D]">
                  <tr className="border-b border-[#BED2E6]/10">
                    <th className={TH}>Employee</th>
                    <th className={TH}>Payslip No.</th>
                    <th className={TH}>Period</th>
                    <th className={TH}>Status</th>
                    <th className={THR}>Gross</th>
                    <th className={THR}>Net pay</th>
                    <th className={TH}><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ run, line, emp }) => {
                    const held = emp.status === "cross-border-unresolved";
                    const href = `/payslips/${payslipId(run.period, emp.id)}`;
                    return (
                      <tr key={`${run.id}-${emp.id}`} onClick={() => router.push(href)} className={`${ROW} cursor-pointer`}>
                        <td className={TD}>
                          <span className="flex items-center gap-2.5">
                            <Avatar name={`${emp.firstName} ${emp.lastName}`} idx={employees.indexOf(emp)} size={30} />
                            <span className="font-semibold text-[#F4F7FA]">{emp.firstName} {emp.lastName}</span>
                          </span>
                        </td>
                        <td className={`${TD} font-mono text-[12px]`}>{payslipId(run.period, emp.id)}</td>
                        <td className={TD}>{periodLabel(run.period)} · RuleSet {run.ruleSetId}</td>
                        <td className={TD}>
                          {held
                            ? <Pill tone="amber"><Icon name="alert" size={12} />Held — Cross-Border Unresolved</Pill>
                            : run.status === "locked" ? <Pill tone="green">Issued</Pill> : <Pill tone="blue">Approved — pending lock</Pill>}
                        </td>
                        <td className={TDR}>{eur(line.result.gross)}</td>
                        <td className={TDR}><span className="font-semibold text-[#F4F7FA]">{eur(line.result.net)}</span></td>
                        <td className={TD}><Icon name="chevR" size={15} className="text-[#7E8997]" /></td>
                      </tr>
                    );
                  })}
                  {rows.length === 0 && (
                    <tr><td colSpan={7}>
                      <EmptyState icon="search" title="No payslips match"
                        body="No issued payslip matches this search and period combination."
                        action={<button onClick={() => { setSearch(""); setPeriod(""); }} className="rounded-lg bg-[#087EF7] px-3.5 py-2 text-[12.5px] font-semibold text-[#F4F7FA]">Clear filters</button>} />
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
