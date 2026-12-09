"use client";
import Link from "next/link";
import { useStore, runTotals, grossForEmployee } from "@/lib/store";
import { calculateMonthlyPayroll } from "@/lib/payroll/engine";
import { LT_2026 } from "@/lib/payroll/rules";
import { eur, daysUntil, nextFilingDeadline, nextPayDate, currentPeriod, periodLabel, fmtDate } from "@/lib/format";
import { Card, Icon, Pill, StatusPill, Avatar } from "@/components/ui";
import MySpace from "@/components/MySpace";

/* One brand gradient for every KPI — the manual reserves status colours
   for state, never decoration, so cards do not cycle green/amber accents. */
function Kpi({ icon, label, value, sub }: {
  icon: string; label: string; value: string; sub: React.ReactNode;
}) {
  return (
    <Card className="group relative overflow-hidden p-5 transition-transform duration-200 hover:-translate-y-0.5">
      <div className="absolute inset-x-0 top-0 h-[3px] opacity-90" style={{ background: "linear-gradient(90deg, #087EF7, #66B3FF)" }} />
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">{label}</div>
          <div className="mt-2 font-display text-[27px] font-semibold leading-none tracking-tight text-[#F4F7FA]">{value}</div>
          <div className="mt-2.5 text-[12.5px] leading-relaxed text-[#B6C0CC]">{sub}</div>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-xl text-[#F4F7FA] shadow-md" style={{ background: "linear-gradient(135deg, #087EF7, #66B3FF)" }}>
          <Icon name={icon} size={21} />
        </div>
      </div>
    </Card>
  );
}

export default function DashboardHome() {
  const { user, employees, runs, audit } = useStore();
  // Employee self-service gets "My space" — own data only, nothing company-wide.
  if (user?.role === "Employee") return <MySpace />;
  const period = currentPeriod();
  const run = runs.find((r) => r.period === period);

  // Estimated month figures: the current run if it exists, otherwise a live engine estimate.
  const estimate = employees.map((e) => {
    const { gross } = grossForEmployee(e);
    return calculateMonthlyPayroll(
      { grossMonthly: gross, npdRequested: e.npdRequested, pillarII: e.pillarII, contractType: e.contractType },
      LT_2026,
    );
  });
  const estNet = estimate.reduce((a, r) => a + r.net, 0);
  const estCost = estimate.reduce((a, r) => a + r.totalEmployerCost, 0);
  const totals = run ? runTotals(run) : null;

  const filing = nextFilingDeadline();
  const filingDays = daysUntil(filing);
  const payDate = nextPayDate();
  const firstName = user?.name.split(" ")[0] ?? "";

  return (
    <div>
      {/* Greeting */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#F4F7FA]">Good day, {firstName}</h1>
          <p className="mt-1 text-sm text-[#B6C0CC]">
            {periodLabel(period)} at VALIDA, MB — payroll, people and filings in one place.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Pill tone="blue"><Icon name="shield" size={12} />RuleSet {LT_2026.id} v{LT_2026.version} active</Pill>
          <Pill tone="slate">Local demo data</Pill>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon="users" label="Headcount" value={String(employees.length)}
          sub={<>{employees.filter((e) => e.status === "active").length} active · {employees.filter((e) => e.status === "cross-border-unresolved").length} cross-border case open</>} />
        <Kpi icon="wallet" label={totals ? `${periodLabel(period)} net pay` : `${periodLabel(period)} net pay (est.)`}
          value={eur(totals ? totals.net : estNet)}
          sub={<>Total employer cost {eur(totals ? totals.totalCost : estCost)}</>} />
        <Kpi icon="calendar" label="Next pay date" value={fmtDate(payDate.toISOString().slice(0, 10))}
          sub={<>{daysUntil(payDate)} days away · monthly, in arrears</>} />
        <Kpi icon="clock" label="Filing deadline" value={`${filingDays} days`}
          sub={<>GPM313 + SAM due {fmtDate(filing.toISOString().slice(0, 10))}</>} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        {/* Payroll status / by employee */}
        <Card className="p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-[#F4F7FA]">{periodLabel(period)} payroll</h2>
              <p className="text-[12.5px] text-[#B6C0CC]">
                {run ? <>Run {run.id} · created by {run.createdByName}</> : "No run yet for this period — figures below are a live estimate from the LT-2026 engine."}
              </p>
            </div>
            {run ? <StatusPill status={run.status} /> : <Link href="/payroll" className="text-[13px] font-semibold text-[#66B3FF] hover:underline">Create run →</Link>}
          </div>
          <div className="space-y-3.5">
            {employees.map((e, i) => {
              const r = run ? run.lines.find((l) => l.employeeId === e.id)?.result : estimate[i];
              if (!r) return null;
              const pct = Math.max(6, Math.round((r.net / Math.max(...estimate.map((x) => x.net), 1)) * 100));
              return (
                <div key={e.id} className="flex items-center gap-3">
                  <Avatar name={`${e.firstName} ${e.lastName}`} idx={i} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13.5px] font-semibold text-[#F4F7FA]">{e.firstName} {e.lastName}
                        <span className="ml-2 hidden text-[11.5px] font-medium text-[#7E8997] sm:inline">{e.title}</span>
                      </span>
                      <span className="text-[13.5px] font-semibold text-[#F4F7FA]">{eur(r.net)} <span className="text-[11px] font-medium text-[#7E8997]">net</span></span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#BED2E6]/6">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#087EF7] to-[#66B3FF] transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {employees.some((e) => e.status === "cross-border-unresolved") && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#E8B34D]/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-[#E8B34D] ring-1 ring-[#E8B34D]/25">
              <Icon name="alert" size={15} className="mt-0.5 shrink-0 text-[#E8B34D]" />
              <span><b>One payslip is held:</b> Saeed Sharifzadeh is flagged <b>Cross-Border — Unresolved</b> (work country Canada). Amounts are illustrative under standard Lithuanian rules until management confirms the applicable tax/social-security regime.</span>
            </div>
          )}
        </Card>

        {/* Bank status */}
        <Card className="relative overflow-hidden p-5">
          <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#66B3FF]/10 blur-2xl" />
          <div className="relative">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[#F4F7FA]">Bank — Revolut Business</h2>
              <Pill tone="amber">Not connected</Pill>
            </div>
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#16212D] p-4 ring-1 ring-[#BED2E6]/8">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0E151D] text-[#F4F7FA] shadow-sm ring-1 ring-[#BED2E6]/8">
                <Icon name="bank" size={21} />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#F4F7FA]">Read-only connection — Phase 2</div>
                <div className="text-[12.5px] text-[#B6C0CC]">Auto-reconciliation of salary payments arrives with the Revolut Business API.</div>
              </div>
            </div>
            <ul className="mt-4 space-y-2 text-[12.5px] text-[#B6C0CC]">
              {["Payments stay manual in Revolut — the system never moves money", "Every payment is recorded with date, amount and reference", "Phase 2 matches bank transactions to payslips automatically"].map((t) => (
                <li key={t} className="flex gap-2"><Icon name="check" size={14} className="mt-0.5 shrink-0 text-[#39C993]" />{t}</li>
              ))}
            </ul>
            <Link href="/bank" className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#66B3FF] hover:underline">
              See how it will work <Icon name="arrow" size={14} />
            </Link>
          </div>
        </Card>
      </div>

      {/* Recent activity */}
      <Card className="mt-4 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[#F4F7FA]">Recent activity</h2>
          <Link href="/audit" className="text-[13px] font-semibold text-[#66B3FF] hover:underline">Full audit log →</Link>
        </div>
        <div className="divide-y divide-[#BED2E6]/10">
          {[...audit].slice(-5).reverse().map((a) => (
            <div key={a.id} className="flex items-start gap-3 py-2.5">
              <span className="mt-0.5 rounded-lg bg-[#087EF7]/8 px-2 py-1 font-mono text-[10.5px] font-semibold text-[#66B3FF]">{a.action}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] text-[#B6C0CC]">{a.detail}</p>
                <p className="text-[11.5px] text-[#7E8997]">{a.actor} · {new Date(a.ts).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
