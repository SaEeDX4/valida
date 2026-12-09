"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useStore, runTotals, grossForEmployee, expectedPayments } from "@/lib/store";
import { calculateMonthlyPayroll } from "@/lib/payroll/engine";
import { LT_2026 } from "@/lib/payroll/rules";
import { eur, money, daysUntil, nextFilingDeadline, nextPayDate, currentPeriod, periodLabel, fmtDate, timeAgo } from "@/lib/format";
import {
  buildLedgerRows, filterLedgerRows, ledgerTotals, cashflowBuckets,
  reconcilePayroll, totalPositionEur, toEur,
} from "@/lib/bank";
import { Card, Icon, Pill, StatusPill, Avatar } from "@/components/ui";
import MySpace from "@/components/MySpace";

/* KPI with a formula breakdown (Stripe pattern): every figure on this
   screen can be opened to show the components that sum to it. */
function Kpi({ icon, label, value, sub, breakdown }: {
  icon: string; label: string; value: string; sub: React.ReactNode;
  breakdown?: { label: string; value: string }[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="relative overflow-hidden p-5">
      <div className="absolute inset-x-0 top-0 h-[3px] opacity-90" style={{ background: "linear-gradient(90deg, #087EF7, #66B3FF)" }} />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">{label}</div>
          <div className="mt-2 font-display text-[24px] font-semibold leading-none tracking-tight text-[#F4F7FA]">{value}</div>
          <div className="mt-2.5 text-[12.5px] leading-relaxed text-[#B6C0CC]">{sub}</div>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#F4F7FA]" style={{ background: "linear-gradient(135deg, #087EF7, #66B3FF)" }}>
          <Icon name={icon} size={19} />
        </div>
      </div>
      {breakdown && (
        <>
          <button onClick={() => setOpen((o) => !o)} className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-[#66B3FF] hover:underline">
            {open ? "Hide breakdown" : "How is this calculated?"} <Icon name="chevD" size={12} className={open ? "rotate-180 transition" : "transition"} />
          </button>
          {open && (
            <div className="mt-2 divide-y divide-[#BED2E6]/8 rounded-xl bg-[#121B25] px-3.5 py-1.5 ring-1 ring-[#BED2E6]/8">
              {breakdown.map((b) => (
                <div key={b.label} className="flex items-baseline justify-between gap-3 py-1.5 text-[12.5px]">
                  <span className="text-[#B6C0CC]">{b.label}</span>
                  <span className="font-medium tabular-nums text-[#F4F7FA]">{b.value}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Card>
  );
}

interface Attention { id: string; tone: "danger" | "warning" | "info" | "success"; icon: string; title: string; detail: string; href: string; cta: string }

export default function DashboardHome() {
  const store = useStore();
  const { user, employees, runs, audit, bank, leaveRequests, filings } = store;
  // Employee self-service gets "My space" — own data only, nothing company-wide.
  if (user?.role === "Employee") return <MySpace />;

  const period = currentPeriod();
  const run = runs.find((r) => r.period === period && !r.offCycle);
  const estimate = employees.map((e) => {
    const { gross } = grossForEmployee(e);
    return calculateMonthlyPayroll(
      { grossMonthly: gross, npdRequested: e.npdRequested, pillarII: e.pillarII, contractType: e.contractType },
      LT_2026,
    );
  });
  const estNet = estimate.reduce((a, r) => a + r.net, 0);
  const estGpm = estimate.reduce((a, r) => a + r.gpm, 0);
  const estSodra = estimate.reduce((a, r) => a + r.sodraEmployee + r.employerSodra, 0);
  const totals = run ? runTotals(run) : null;

  const filing = nextFilingDeadline();
  const filingDays = daysUntil(filing);
  const payDate = nextPayDate();
  const firstName = user?.name.split(" ")[0] ?? "";

  const totalCash = totalPositionEur(bank.accounts);
  const eurBalance = bank.accounts.filter((a) => a.currency === "EUR").reduce((a, x) => a + x.balance, 0);
  const fundingNeed = totals ? totals.net : estNet;
  const funded = eurBalance >= fundingNeed;

  const rows = useMemo(() => buildLedgerRows(bank.transactions, bank.counterparties), [bank]);
  const monthRows = useMemo(
    () => filterLedgerRows(rows, { from: `${period}-01`, to: `${period}-31` }).filter((r) => r.currency === "EUR"),
    [rows, period],
  );
  const monthTotals = ledgerTotals(monthRows);
  const buckets = cashflowBuckets(monthRows, "day");
  const maxBucket = Math.max(1, ...buckets.map((b) => b.moneyIn + b.moneyOut));

  const recon = useMemo(
    () => reconcilePayroll(expectedPayments(runs, employees), bank.transactions),
    [runs, employees, bank],
  );
  const exceptions = recon.filter((l) => l.status === "amount_mismatch" || l.status === "unmatched_bank" || l.status === "failed_payment");

  /* ------------------------- needs attention queue ------------------------ */
  const attention: Attention[] = [];
  for (const r of runs) {
    if (r.status === "calculated" && r.createdBy !== user?.id) {
      attention.push({ id: `appr-${r.id}`, tone: "warning", icon: "wallet", title: `${periodLabel(r.period)} payroll awaits your approval`,
        detail: `Created by ${r.createdByName}. Net ${eur(runTotals(r).net)} to ${r.lines.length} employees. Four-eyes is satisfied — you did not create this run.`,
        href: `/payroll/${r.id}`, cta: "Review & approve" });
    } else if (r.status === "calculated" && r.createdBy === user?.id) {
      attention.push({ id: `wait-${r.id}`, tone: "info", icon: "clock", title: `${periodLabel(r.period)} payroll is in review`,
        detail: "You created this run, so four-eyes requires a different approver. Nothing is blocked — it is waiting on Finance or the MD.",
        href: `/payroll/${r.id}`, cta: "Open run" });
    }
    if (r.status === "approved") {
      const t = runTotals(r);
      attention.push(funded
        ? { id: `fund-${r.id}`, tone: "success", icon: "check", title: `${periodLabel(r.period)} payroll is funded and ready to lock`,
            detail: `EUR balances ${eur(eurBalance)} cover the net ${eur(t.net)} due ${fmtDate(payDate.toISOString().slice(0, 10))}. Locking releases the payslips.`,
            href: `/payroll/${r.id}`, cta: "Lock the run" }
        : { id: `fund-${r.id}`, tone: "danger", icon: "alert", title: `${periodLabel(r.period)} payroll is approved but underfunded`,
            detail: `Net ${eur(t.net)} is due, but EUR balances total ${eur(eurBalance)} — shortfall ${eur(t.net - eurBalance)}. Top up the Payroll account before the pay date.`,
            href: "/bank", cta: "Open bank" });
    }
    if (r.status === "locked" && !filings.some((f) => f.runId === r.id)) {
      attention.push({ id: `fil-${r.id}`, tone: "warning", icon: "send", title: `Filings for ${periodLabel(r.period)} have not been generated`,
        detail: `GPM313 + SAM are due by the 15th of next month. They can only be generated from this locked run.`,
        href: "/filings", cta: "Generate filings" });
    }
  }
  const pendingLeave = leaveRequests.filter((r) => r.status === "pending" && r.employeeId !== user?.employeeId);
  if (pendingLeave.length > 0) {
    attention.push({ id: "leave", tone: "info", icon: "sun", title: `${pendingLeave.length} leave request${pendingLeave.length > 1 ? "s" : ""} awaiting a decision`,
      detail: pendingLeave.map((r) => `${r.id} (${r.type}, ${fmtDate(r.startDate)} → ${fmtDate(r.endDate)})`).join(" · "),
      href: "/leave", cta: "Decide" });
  }
  if (exceptions.length > 0) {
    attention.push({ id: "recon", tone: "warning", icon: "scale", title: `${exceptions.length} payroll reconciliation exception${exceptions.length > 1 ? "s" : ""} in the bank`,
      detail: exceptions.map((l) => l.status === "amount_mismatch"
        ? `${l.expected?.reference}: expected ${eur(l.expected?.amount ?? 0)}, bank paid ${eur(l.actualAmount ?? 0)}`
        : `${l.tx?.reference}: bank debit of ${eur(l.actualAmount ?? 0)} matches no expected payment`).join(" · "),
      href: "/bank", cta: "Review in Bank" });
  }
  if (employees.some((e) => e.status === "cross-border-unresolved")) {
    attention.push({ id: "xborder", tone: "warning", icon: "alert", title: "One payslip is held — cross-border regime unresolved",
      detail: "Saeed Sharifzadeh works from Canada. His figures are illustrative under standard Lithuanian rules until management confirms the applicable tax/social-security regime.",
      href: "/employees?sel=EMP001", cta: "Open record" });
  }

  const TONE: Record<Attention["tone"], string> = {
    danger: "bg-[#FF667C]/10 text-[#FF667C] ring-[#FF667C]/25",
    warning: "bg-[#E8B34D]/10 text-[#E8B34D] ring-[#E8B34D]/25",
    info: "bg-[#087EF7]/10 text-[#66B3FF] ring-[#087EF7]/25",
    success: "bg-[#39C993]/10 text-[#39C993] ring-[#39C993]/25",
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] font-semibold tracking-tight text-[#F4F7FA]">Good day, {firstName}</h1>
          <p className="mt-1 text-[13.5px] text-[#B6C0CC]">{periodLabel(period)} at VALIDA, MB — what needs you, then the numbers.</p>
        </div>
        <div className="flex items-center gap-2">
          <Pill tone="blue"><Icon name="shield" size={12} />RuleSet {LT_2026.id} v{LT_2026.version} active</Pill>
          <Pill tone="slate">{store.production ? "Live server data" : "Local demo data"}</Pill>
        </div>
      </div>

      {/* Tier 0 — what needs action */}
      <Card className="mb-4 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-[15px] font-semibold text-[#F4F7FA]">Needs your attention</h2>
          <span className="text-[12px] text-[#7E8997]">{attention.length} item{attention.length === 1 ? "" : "s"}</span>
        </div>
        {attention.length === 0 ? (
          <p className="flex items-center gap-2 text-[13.5px] text-[#B6C0CC]"><Icon name="check" size={16} className="text-[#39C993]" /> Nothing is waiting on you. Payroll, filings and the bank are all in a clean state.</p>
        ) : (
          <div className="divide-y divide-[#BED2E6]/8">
            {attention.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${TONE[a.tone]}`}><Icon name={a.icon} size={17} /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-[#F4F7FA]">{a.title}</div>
                  <div className="mt-0.5 text-[12.5px] leading-relaxed text-[#B6C0CC]">{a.detail}</div>
                </div>
                <Link href={a.href} className="shrink-0 rounded-lg bg-[#0E151D] px-3 py-2 text-[12.5px] font-semibold text-[#F4F7FA] ring-1 ring-[#BED2E6]/15 transition hover:bg-[#16212D]">{a.cta} →</Link>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Tier 1 — KPI strip with breakdowns */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon="bank" label="Cash position" value={store.production && bank.connection.status === "not-connected" ? "—" : eur(totalCash)}
          sub={store.production && bank.connection.status === "not-connected"
            ? <>Bank not connected — no figures until the Revolut key is configured</>
            : <>Across {bank.accounts.length} accounts · as of {timeAgo(bank.connection.lastSyncAt)}{store.production ? "" : " · demo data"}</>}
          breakdown={[
            ...bank.accounts.map((a) => ({ label: `${a.name} (${a.currency})`, value: `${money(a.balance, a.currency)}${a.currency !== "EUR" ? ` ≈ ${eur(toEur(a.balance, a.currency))}` : ""}` })),
            { label: store.production ? "Converted at indicative rates (GBP 1.17 · USD 0.92)" : "Converted at indicative demo rates (GBP 1.17, USD 0.92)", value: "" },
          ]} />
        <Kpi icon="wallet" label={totals ? `${periodLabel(period)} net pay` : `${periodLabel(period)} net pay (est.)`}
          value={eur(totals ? totals.net : estNet)}
          sub={<>Total employer cost {eur(totals ? totals.totalCost : estimate.reduce((a, r) => a + r.totalEmployerCost, 0))}</>}
          breakdown={employees.map((e, i) => ({ label: `${e.firstName} ${e.lastName}`, value: eur(run ? run.lines.find((l) => l.employeeId === e.id)?.result.net ?? 0 : estimate[i].net) }))} />
        <Kpi icon="calendar" label="Next pay date" value={fmtDate(payDate.toISOString().slice(0, 10))}
          sub={<>{daysUntil(payDate)} days away · {store.production && bank.connection.status === "not-connected" ? <span className="text-[#B6C0CC]">Bank not connected — funding unknown</span> : funded ? <span className="text-[#39C993]">Funded — EUR {eur(eurBalance)}</span> : <span className="text-[#FF667C]">Shortfall {eur(fundingNeed - eurBalance)}</span>}</>}
          breakdown={[
            { label: "Net pay due", value: eur(fundingNeed) },
            ...bank.accounts.filter((a) => a.currency === "EUR").map((a) => ({ label: `${a.name} balance`, value: eur(a.balance) })),
            { label: "Funding state", value: funded ? "Sufficient" : "Insufficient" },
          ]} />
        <Kpi icon="clock" label="Filing deadline" value={`${filingDays} days`}
          sub={<>GPM313 + SAM due {fmtDate(filing.toISOString().slice(0, 10))}</>}
          breakdown={[
            { label: `GPM due (${periodLabel(period)}, ${totals ? "locked run" : "estimate"})`, value: eur(totals ? totals.gpm : estGpm) },
            { label: "Sodra due (employee + employer)", value: eur(totals ? totals.sodraEmployee + totals.employerSodra : estSodra) },
            { label: "Submission", value: "MD files in EDS/EDAS with e-signature" },
          ]} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        {/* Payroll status */}
        <Card className="p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-[15px] font-semibold text-[#F4F7FA]">{periodLabel(period)} payroll</h2>
              <p className="text-[12.5px] text-[#B6C0CC]">
                {run ? <>Run {run.id} · created by {run.createdByName}</> : "No run yet for this period — figures are a live estimate from the LT-2026 engine."}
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
                  <Avatar name={`${e.firstName} ${e.lastName}`} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold text-[#F4F7FA]">{e.firstName} {e.lastName}
                        <span className="ml-2 hidden text-[11.5px] font-medium text-[#7E8997] sm:inline">{e.title}</span>
                      </span>
                      <span className="text-[13px] font-semibold tabular-nums text-[#F4F7FA]">{eur(r.net)} <span className="text-[11px] font-medium text-[#7E8997]">net</span></span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#BED2E6]/6">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#087EF7] to-[#66B3FF]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Cash summary — fed by the bank ledger */}
        <Card className="p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="font-display text-[15px] font-semibold text-[#F4F7FA]">Cash — {periodLabel(period)}</h2>
            <Link href="/bank" className="text-[12.5px] font-semibold text-[#66B3FF] hover:underline">Bank →</Link>
          </div>
          <p className="text-[12px] text-[#7E8997]">EUR accounts · completed transactions{store.production ? "" : " · demo data"}</p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div><div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">In</div><div className="mt-1 text-[14px] font-semibold tabular-nums text-[#F4F7FA]">{eur(monthTotals.moneyIn)}</div></div>
            <div><div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Out</div><div className="mt-1 text-[14px] font-semibold tabular-nums text-[#F4F7FA]">{eur(monthTotals.moneyOut)}</div></div>
            <div><div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Net</div><div className={`mt-1 text-[14px] font-semibold tabular-nums ${monthTotals.net >= 0 ? "text-[#39C993]" : "text-[#FF667C]"}`}>{eur(monthTotals.net)}</div></div>
          </div>
          {/* Mini cashflow — zero-based bars, labelled (Apple R14–R16) */}
          <div className="mt-4 flex h-20 items-end gap-[3px]" role="img" aria-label={`Daily cashflow for ${periodLabel(period)}: money in ${eur(monthTotals.moneyIn)}, money out ${eur(monthTotals.moneyOut)}`}>
            {buckets.map((b) => (
              <div key={b.key} className="flex flex-1 flex-col items-center justify-end gap-1" title={`${b.label}: in ${eur(b.moneyIn)} · out ${eur(b.moneyOut)}`}>
                <div className="w-full rounded-sm bg-[#087EF7]" style={{ height: `${b.moneyIn > 0 ? Math.max(4, (b.moneyIn / maxBucket) * 52) : 0}px` }} />
                <div className="w-full rounded-sm bg-[#BED2E6]/40" style={{ height: `${b.moneyOut > 0 ? Math.max(3, (b.moneyOut / maxBucket) * 52) : 0}px` }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[10.5px] text-[#7E8997]">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[#087EF7]" /> Money in</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[#BED2E6]/40" /> Money out</span>
          </div>
          <p className="mt-3 text-[12.5px] leading-relaxed text-[#B6C0CC]">
            {monthTotals.net >= 0
              ? `${periodLabel(period)} is cash-positive so far — ${eur(monthTotals.net)} more came in than went out across the EUR accounts.`
              : `${periodLabel(period)} is cash-negative so far — ${eur(-monthTotals.net)} more went out than came in across the EUR accounts.`}
          </p>
        </Card>
      </div>

      {/* Recent activity */}
      <Card className="mt-4 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-[15px] font-semibold text-[#F4F7FA]">Recent activity</h2>
          <Link href="/audit" className="text-[13px] font-semibold text-[#66B3FF] hover:underline">Full audit log →</Link>
        </div>
        <div className="divide-y divide-[#BED2E6]/8">
          {[...audit].slice(-8).reverse().map((a) => (
            <div key={a.id} className="flex items-start gap-3 py-2.5">
              <span className="mt-0.5 shrink-0 rounded-lg bg-[#087EF7]/8 px-2 py-1 font-mono text-[10.5px] font-semibold text-[#66B3FF]">{a.action}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] text-[#B6C0CC]">{a.detail}</p>
                <p className="text-[11.5px] text-[#7E8997]">{a.actor} · {new Date(a.ts).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
