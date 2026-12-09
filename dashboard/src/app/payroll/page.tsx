"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore, runTotals } from "@/lib/store";
import { eur, currentPeriod, periodLabel, fmtDate } from "@/lib/format";
import { filingDeadlineForPeriod } from "@/lib/filings";
import { computeVariances, previousRun, lifecycleLabel } from "@/lib/runReview";
import { Card, PageHeader, Pill, PrimaryButton, GhostButton, Icon, Restricted, EmptyState, TH, THR, TD, TDR, ROW, Field, SELECT } from "@/components/ui";

export default function PayrollPage() {
  const store = useStore();
  const { runs, employees, user, bank } = store;
  const router = useRouter();
  const [period, setPeriod] = useState(currentPeriod());
  const [offCycle, setOffCycle] = useState(false);

  const sorted = useMemo(() => [...runs].sort((a, b) => b.period.localeCompare(a.period) || a.id.localeCompare(b.id)), [runs]);
  const existing = runs.find((r) => r.period === period && (offCycle ? r.offCycle : !r.offCycle));

  if (user?.role === "Employee") return <Restricted what="Payroll runs" />;

  // Month options: a window around the current period.
  const months: string[] = [];
  const now = new Date();
  for (let i = -3; i <= 2; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

  const create = () => {
    const run = store.createRun(period, { offCycle });
    router.push(`/payroll/${run.id}`);
  };

  return (
    <div>
      <PageHeader title="Payroll Runs"
        sub="One run per month, pre-calculated from contracts — your work starts at review, not data entry. Prepare → Review → Approve & fund, with a second person approving (four-eyes)." />

      {/* Create panel */}
      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-52">
            <Field label="Period">
              <select value={period} onChange={(e) => setPeriod(e.target.value)} className={SELECT}>
                {months.map((m) => <option key={m} value={m}>{periodLabel(m)} ({m})</option>)}
              </select>
            </Field>
          </div>
          <label className="flex cursor-pointer items-center gap-2 pb-2.5 text-[13px] text-[#B6C0CC]">
            <input type="checkbox" checked={offCycle} onChange={(e) => setOffCycle(e.target.checked)} className="h-4 w-4 accent-[#087EF7]" />
            Off-cycle run (bonus / correction)
          </label>
          {existing ? (
            <div className="flex items-center gap-3 pb-1.5">
              <span className="text-[13px] text-[#B6C0CC]">A {offCycle ? "off-cycle " : ""}run already exists for {periodLabel(period)}.</span>
              <GhostButton onClick={() => router.push(`/payroll/${existing.id}`)}>Open it</GhostButton>
            </div>
          ) : (
            <PrimaryButton onClick={create} className="mb-0.5">
              <Icon name="plus" size={15} /> Create {periodLabel(period)} run
            </PrimaryButton>
          )}
          <span className="ml-auto pb-2 text-[12px] text-[#7E8997]">Calculated under RuleSet LT-2026 · pay date = last day of the month · filings due the 15th of the next</span>
        </div>
      </Card>

      {sorted.length === 0 ? (
        <Card>
          <EmptyState icon="wallet" title="No payroll runs yet"
            body="Create the first run above — the engine calculates every employee under RuleSet LT-2026, ready for review and a second-person approval." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="nice-scroll overflow-x-auto">
            <table className="w-full min-w-[980px] text-left">
              <thead className="sticky top-0 z-10 bg-[#16212D]">
                <tr className="border-b border-[#BED2E6]/10">
                  <th className={TH}>Period ↓</th>
                  <th className={TH}>Status</th>
                  <th className={THR}>Gross</th>
                  <th className={THR}>GPM</th>
                  <th className={THR}>Sodra (ee)</th>
                  <th className={THR}>Net pay</th>
                  <th className={THR}>Employer cost</th>
                  <th className={THR}>People</th>
                  <th className={TH}>Filing deadline</th>
                  <th className={TH}>Flags</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((run) => {
                  const t = runTotals(run);
                  const prev = previousRun(runs, run);
                  const flags = computeVariances(run, prev, employees);
                  const life = lifecycleLabel(run, bank);
                  const deadline = filingDeadlineForPeriod(run.period);
                  return (
                    <tr key={run.id} className={`${ROW} cursor-pointer`} onClick={() => router.push(`/payroll/${run.id}`)}>
                      <td className={TD}>
                        <Link href={`/payroll/${run.id}`} className="font-semibold text-[#F4F7FA] hover:underline" onClick={(e) => e.stopPropagation()}>
                          {periodLabel(run.period)}
                        </Link>
                        <span className="block text-[11px] text-[#7E8997]">{run.id}{run.offCycle ? " · off-cycle" : ""} · by {run.createdByName}</span>
                      </td>
                      <td className={TD}><Pill tone={life.tone}>{life.label}</Pill></td>
                      <td className={TDR}>{eur(t.gross)}</td>
                      <td className={TDR}>{eur(t.gpm)}</td>
                      <td className={TDR}>{eur(t.sodraEmployee)}</td>
                      <td className={`${TDR} text-[#087EF7]`}>{eur(t.net)}</td>
                      <td className={TDR}>{eur(t.totalCost)}</td>
                      <td className={TDR}>{run.lines.length}</td>
                      <td className={TD}>{fmtDate(deadline.toISOString().slice(0, 10))}</td>
                      <td className={TD}>
                        {flags.length > 0
                          ? <Pill tone="amber"><Icon name="flag" size={11} />{flags.length} to explain</Pill>
                          : <span className="text-[12px] text-[#7E8997]">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-[#BED2E6]/[0.035] px-4 py-3.5 text-[12.5px] leading-relaxed text-[#B6C0CC] ring-1 ring-[#BED2E6]/8">
        <Icon name="scale" size={15} className="mt-0.5 shrink-0 text-[#087EF7]" />
        <span><b className="text-[#F4F7FA]">How a run flows:</b> Prepare (changes only) → Review against the previous run, with a written note for every flagged variance → Approve by a <b>different</b> person than the creator (four-eyes), bound to the reviewed figures → funding check against the bank → Lock. A locked run can never be edited — corrections happen in a new run, so the audit trail stays clean.</span>
      </div>
    </div>
  );
}
