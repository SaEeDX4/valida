"use client";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useStore, grossForEmployee, type Employee } from "@/lib/store";
import { eur, maskIban, fmtDate } from "@/lib/format";
import { Card, PageHeader, StatusPill, Avatar, Icon, Restricted, Drawer, EmptyState, TH, THR, TD, TDR, ROW, INPUT } from "@/components/ui";
import EmployeeRecord from "@/components/EmployeeRecord";

type SortKey = "name" | "gross" | "start";
const PAGE_SIZE = 25;

export default function EmployeesPage() {
  const { employees, user, logAudit } = useStore();
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [contract, setContract] = useState<string>("all");
  const [dept, setDept] = useState<string>("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Deep link from search/palette: /employees?sel=EMP001 opens the blade.
  useEffect(() => {
    const sel = params.get("sel");
    if (sel && employees.some((e) => e.id === sel)) setSelectedId(sel);
  }, [params, employees]);

  // Viewing a record is audited (once per selection).
  useEffect(() => {
    if (selectedId) {
      const emp = employees.find((e) => e.id === selectedId);
      if (emp) logAudit("EMPLOYEE_VIEWED", `Employee record ${emp.id} (${emp.firstName} ${emp.lastName}) viewed.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const departments = useMemo(() => [...new Set(employees.map((e) => e.department))], [employees]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = employees.filter((e) => {
      if (status !== "all" && e.status !== status) return false;
      if (contract !== "all" && e.contractType !== contract) return false;
      if (dept !== "all" && e.department !== dept) return false;
      if (q && !`${e.firstName} ${e.lastName} ${e.title} ${e.id} ${e.email}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const gross = (e: Employee) => grossForEmployee(e).gross;
    return list.sort((a, b) => {
      const c = sort.key === "name"
        ? `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`)
        : sort.key === "gross" ? gross(a) - gross(b) : a.startDate.localeCompare(b.startDate);
      return c * sort.dir;
    });
  }, [employees, search, status, contract, dept, sort]);

  const pageRows = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const selected = employees.find((e) => e.id === selectedId) ?? null;
  const filtersActive = search || status !== "all" || contract !== "all" || dept !== "all";

  if (user?.role === "Employee") return <Restricted what="The employee directory" />;

  const sortHeader = (key: SortKey, label: string, right = false) => (
    <th className={right ? THR : TH}>
      <button onClick={() => { setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : 1 })); setPage(0); }}
        className="inline-flex items-center gap-1 uppercase tracking-[0.12em] hover:text-[#F4F7FA]">
        {label}
        {sort.key === key
          ? <span aria-label={sort.dir === 1 ? "ascending" : "descending"}>{sort.dir === 1 ? "↑" : "↓"}</span>
          : <Icon name="sort" size={11} className="opacity-50" />}
      </button>
    </th>
  );

  const chip = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-[12px] font-semibold ring-1 ring-inset transition ${active ? "bg-[#087EF7]/20 text-[#F4F7FA] ring-[#087EF7]/40" : "bg-[#0E151D] text-[#B6C0CC] ring-[#BED2E6]/15 hover:text-[#F4F7FA]"}`;

  return (
    <div>
      <PageHeader title="Employees" sub="Everyone on Valida's payroll. Select a row to open the record beside the list — contract, calculation, pay history and leave in one place." />

      {/* Filters directly above the table (Material R10) */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-[280px]">
          <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7E8997]" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Search name, role, ID…"
            className={`${INPUT} pl-9`} aria-label="Search employees" />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Status filter">
          {[["all", "All statuses"], ["active", "Active"], ["cross-border-unresolved", "Cross-border"], ["on-leave", "On leave"]].map(([v, label]) => (
            <button key={v} className={chip(status === v)} onClick={() => { setStatus(v); setPage(0); }}>{label}</button>
          ))}
        </div>
        <select value={contract} onChange={(e) => { setContract(e.target.value); setPage(0); }} className="rounded-full bg-[#0E151D] px-3 py-1.5 text-[12px] font-semibold text-[#B6C0CC] ring-1 ring-[#BED2E6]/15" aria-label="Contract type">
          <option value="all">All contracts</option><option value="indefinite">Indefinite</option><option value="fixed-term">Fixed-term</option>
        </select>
        <select value={dept} onChange={(e) => { setDept(e.target.value); setPage(0); }} className="rounded-full bg-[#0E151D] px-3 py-1.5 text-[12px] font-semibold text-[#B6C0CC] ring-1 ring-[#BED2E6]/15" aria-label="Department">
          <option value="all">All departments</option>
          {departments.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        {filtersActive && (
          <button onClick={() => { setSearch(""); setStatus("all"); setContract("all"); setDept("all"); setPage(0); }}
            className="text-[12.5px] font-semibold text-[#66B3FF] hover:underline">Clear all</button>
        )}
        <span className="ml-auto text-[12px] text-[#7E8997]">{filtered.length} of {employees.length} employees</span>
      </div>

      <Card className="overflow-hidden">
        <div className="nice-scroll overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead className="sticky top-0 z-10 bg-[#16212D]">
              <tr className="border-b border-[#BED2E6]/10">
                {sortHeader("name", "Employee")}
                <th className={TH}>Contract</th>
                <th className={TH}>Pay basis</th>
                {sortHeader("gross", "Gross / month", true)}
                <th className={TH}>IBAN</th>
                {sortHeader("start", "Started")}
                <th className={TH}>Status</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((e) => (
                <tr key={e.id} onClick={() => setSelectedId(e.id)}
                  className={`${ROW} cursor-pointer ${selectedId === e.id ? "bg-[#087EF7]/10" : ""}`} aria-selected={selectedId === e.id}>
                  <td className={TD}>
                    <span className="flex items-center gap-3">
                      <Avatar name={`${e.firstName} ${e.lastName}`} size={34} />
                      <span>
                        <span className="block text-[13.5px] font-semibold text-[#F4F7FA]">{e.firstName} {e.lastName}</span>
                        <span className="block text-[11.5px] text-[#7E8997]">{e.title} · {e.department}</span>
                      </span>
                    </span>
                  </td>
                  <td className={TD}>{e.contractType === "indefinite" ? "Indefinite" : "Fixed-term"}</td>
                  <td className={TD}>{e.payType === "hourly" ? <>{eur(e.hourlyRate ?? 0)}/hr · {e.hoursPerWeek} h/wk</> : <>{eur(e.monthlySalary ?? 0)}/mo</>}</td>
                  <td className={TDR}>{eur(grossForEmployee(e).gross)}</td>
                  <td className={`${TD} whitespace-nowrap font-mono text-[12px]`}>{maskIban(e.iban)}</td>
                  <td className={TD}>{fmtDate(e.startDate)}</td>
                  <td className={TD}><StatusPill status={e.status} /></td>
                </tr>
              ))}
              {pageRows.length === 0 && (
                <tr><td colSpan={7}>
                  <EmptyState icon="users" title="No employees match these filters"
                    body="Nobody in the directory matches the current search and filters. Clear them to see everyone again."
                    action={<button onClick={() => { setSearch(""); setStatus("all"); setContract("all"); setDept("all"); }} className="rounded-lg bg-[#087EF7] px-3.5 py-2 text-[12.5px] font-semibold text-[#F4F7FA]">Clear filters</button>} />
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
        {/* Pagination — bottom only: rows-per-page + range + total (Material R10) */}
        <div className="flex flex-wrap items-center gap-3 border-t border-[#BED2E6]/8 bg-[#16212D]/60 px-4 py-2.5 text-[12px] text-[#7E8997]">
          <Icon name="lock" size={13} className="shrink-0" />
          <span className="min-w-0 flex-1">IBANs are masked in lists; full values live on the record, and viewing a record is audited.</span>
          <span>{filtered.length === 0 ? 0 : page * PAGE_SIZE + 1}–{Math.min(filtered.length, (page + 1) * PAGE_SIZE)} of {filtered.length}</span>
          <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="rounded-md p-1 hover:bg-[#BED2E6]/10 disabled:opacity-30" aria-label="Previous page"><Icon name="chevL" size={14} /></button>
          <button disabled={(page + 1) * PAGE_SIZE >= filtered.length} onClick={() => setPage((p) => p + 1)} className="rounded-md p-1 hover:bg-[#BED2E6]/10 disabled:opacity-30" aria-label="Next page"><Icon name="chevR" size={14} /></button>
        </div>
      </Card>

      <Drawer open={!!selected} onClose={() => setSelectedId(null)}
        title={selected ? `${selected.firstName} ${selected.lastName}` : ""}
        sub={selected ? `${selected.id} · ${selected.title}` : ""} width={560}>
        {selected && (
          <>
            <EmployeeRecord emp={selected} inBlade />
            <Link href={`/employees/${selected.id}`} className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#66B3FF] hover:underline">
              Open full record <Icon name="arrow" size={14} />
            </Link>
          </>
        )}
      </Drawer>
    </div>
  );
}
