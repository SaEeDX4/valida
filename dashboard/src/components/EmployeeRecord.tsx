"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useStore, grossForEmployee, expectedPayments, type Employee } from "@/lib/store";
import { calculateMonthlyPayroll, averageMonthlyHours } from "@/lib/payroll/engine";
import { LT_2026 } from "@/lib/payroll/rules";
import { leaveBalance, workingDaysBetween, LEAVE_TYPE_LABEL } from "@/lib/leave";
import { eur, maskIban, fmtDate, periodLabel } from "@/lib/format";
import { reconcilePayroll } from "@/lib/bank";
import { StatusPill, Pill, Icon, DetailRow, Avatar } from "./ui";
import { CopyButton } from "./Toast";

/**
 * The per-worker money page (Deel pattern): contract, current-period
 * breakdown, due dates and the full payment history in one place.
 * Rendered inside the list blade and as the full /employees/[id] page.
 */
export default function EmployeeRecord({ emp, inBlade = false }: { emp: Employee; inBlade?: boolean }) {
  const { runs, leaveRequests, bank } = useStore();
  const [tab, setTab] = useState<"overview" | "pay" | "leave">("overview");
  const [ibanRevealed, setIbanRevealed] = useState(false);

  const { gross, hours } = grossForEmployee(emp);
  const r = calculateMonthlyPayroll(
    { grossMonthly: gross, npdRequested: emp.npdRequested, pillarII: emp.pillarII, contractType: emp.contractType },
    LT_2026,
  );

  const myExpected = useMemo(() => expectedPayments(runs, [emp]), [runs, emp]);
  const myRecon = useMemo(
    () => reconcilePayroll(myExpected, bank.transactions),
    [myExpected, bank],
  );

  const year = new Date().getFullYear();
  const bal = leaveBalance(emp.id, leaveRequests, year);
  const mine = leaveRequests.filter((x) => x.employeeId === emp.id);

  const payStatus = (period: string) => {
    const line = myRecon.find((l) => l.expected?.period === period);
    if (!line) return <Pill tone="slate">Not in a locked run</Pill>;
    switch (line.status) {
      case "matched": return <Pill tone="green"><Icon name="check" size={11} />Paid — matched in bank</Pill>;
      case "amount_mismatch": return <Pill tone="red"><Icon name="alert" size={11} />Paid {eur(line.actualAmount ?? 0)} — mismatch</Pill>;
      case "missing": return <Pill tone="amber"><Icon name="clock" size={11} />Awaiting bank payment</Pill>;
      case "failed_payment": return <Pill tone="red"><Icon name="alert" size={11} />Payment failed</Pill>;
      default: return <Pill tone="slate">{line.status}</Pill>;
    }
  };

  const tabs = [
    { id: "overview" as const, label: "Overview" },
    { id: "pay" as const, label: "Pay history" },
    { id: "leave" as const, label: "Leave" },
  ];

  return (
    <div>
      {!inBlade && (
        <div className="mb-5 flex flex-wrap items-center gap-4">
          <Avatar name={`${emp.firstName} ${emp.lastName}`} size={56} />
          <div className="flex-1">
            <h1 className="font-display text-[22px] font-semibold tracking-tight text-[#F4F7FA]">{emp.firstName} {emp.lastName}</h1>
            <p className="text-[13px] text-[#B6C0CC]">{emp.title} · {emp.department} · {emp.id}</p>
          </div>
          <StatusPill status={emp.status} />
        </div>
      )}
      {inBlade && (
        <div className="mb-4 flex items-center gap-3">
          <Avatar name={`${emp.firstName} ${emp.lastName}`} size={44} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-semibold text-[#F4F7FA]">{emp.title} · {emp.department}</div>
            <div className="text-[12px] text-[#7E8997]">{emp.id} · since {fmtDate(emp.startDate)}</div>
          </div>
          <StatusPill status={emp.status} />
        </div>
      )}

      {emp.status === "cross-border-unresolved" && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#E8B34D]/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-[#E8B34D] ring-1 ring-[#E8B34D]/25">
          <Icon name="alert" size={15} className="mt-0.5 shrink-0" />
          <span><b>Cross-Border — Unresolved.</b> Works from {emp.workCountry}. Figures below are <b>illustrative only</b> under standard Lithuanian rules until management confirms the applicable tax/social-security regime.</span>
        </div>
      )}

      <div className="mb-4 flex gap-1 rounded-xl bg-[#0E151D] p-1 ring-1 ring-[#BED2E6]/10" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`flex-1 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition ${tab === t.id ? "bg-[#087EF7]/20 text-[#F4F7FA] ring-1 ring-[#087EF7]/30" : "text-[#7E8997] hover:text-[#F4F7FA]"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div>
          <div className="divide-y divide-[#BED2E6]/8">
            <DetailRow label="Contract type">{emp.contractType === "indefinite" ? "Indefinite (neterminuota)" : "Fixed-term (terminuota)"}</DetailRow>
            <DetailRow label="Start date">{fmtDate(emp.startDate)}</DetailRow>
            <DetailRow label="Pay basis">
              {emp.payType === "hourly" ? <>{eur(emp.hourlyRate ?? 0)}/hour · {emp.hoursPerWeek} h/week · avg {hours} h/month</> : <>{eur(emp.monthlySalary ?? 0)} / month</>}
            </DetailRow>
            <DetailRow label="NPD">{emp.npdRequested ? "Applied — written request on file" : "Not applied (no written request)"}</DetailRow>
            <DetailRow label="Pillar II">{emp.pillarII ? "Elected (+3.00% employee Sodra)" : "Not elected"}</DetailRow>
            <DetailRow label="Tax residency">{emp.taxResidency}</DetailRow>
            <DetailRow label="Work country">{emp.workCountry}</DetailRow>
            <DetailRow label="Email">{emp.email}</DetailRow>
            <DetailRow label="IBAN">
              <span className="inline-flex items-center gap-1">
                <span className="font-mono text-[12px]">{ibanRevealed ? emp.iban : maskIban(emp.iban)}</span>
                <button onClick={() => setIbanRevealed((v) => !v)} className="rounded-md p-1 text-[#66B3FF] hover:bg-[#087EF7]/10" aria-label={ibanRevealed ? "Hide IBAN" : "Reveal IBAN"}>
                  <Icon name="eye" size={14} />
                </button>
                {ibanRevealed && <CopyButton value={emp.iban} label="Copy" />}
              </span>
            </DetailRow>
          </div>

          <h3 className="mb-1 mt-5 font-display text-[13.5px] font-semibold text-[#F4F7FA]">Monthly calculation — LT-2026 engine</h3>
          <p className="mb-2 text-[11.5px] text-[#7E8997]">Every figure decomposable (RuleSet {LT_2026.id} v{LT_2026.version})</p>
          <div className="space-y-1.5 rounded-xl bg-[#121B25] p-3.5 ring-1 ring-[#BED2E6]/8 text-[13px]">
            <div className="flex justify-between"><span className="text-[#B6C0CC]">Gross</span><b className="tabular-nums text-[#F4F7FA]">{eur(r.gross)}</b></div>
            <div className="flex justify-between"><span className="text-[#B6C0CC]">NPD applied</span><span className="tabular-nums">{r.npd ? `− ${eur(r.npd)}` : "—"}</span></div>
            <div className="flex justify-between"><span className="text-[#B6C0CC]">GPM income tax <span className="text-[#7E8997]">(on {eur(r.taxableIncome)} taxable)</span></span><span className="tabular-nums">− {eur(r.gpm)}</span></div>
            <div className="flex justify-between"><span className="text-[#B6C0CC]">Sodra — VSD 12.52%</span><span className="tabular-nums">− {eur(r.sodraVsd)}</span></div>
            <div className="flex justify-between"><span className="text-[#B6C0CC]">Sodra — PSD 6.98%</span><span className="tabular-nums">− {eur(r.sodraPsd)}</span></div>
            {emp.pillarII && <div className="flex justify-between"><span className="text-[#B6C0CC]">Sodra — pillar II 3.00%</span><span className="tabular-nums">− {eur(r.sodraPillarII)}</span></div>}
            <div className="flex justify-between border-t border-dashed border-[#BED2E6]/15 pt-2"><span className="font-semibold text-[#B6C0CC]">Net pay</span><b className="text-[15px] tabular-nums text-[#087EF7]">{eur(r.net)}</b></div>
            <div className="flex justify-between pt-1 text-[12.5px]"><span className="text-[#7E8997]">Sodra — employer ({(r.employerRate * 100).toFixed(2)}%)</span><span className="tabular-nums text-[#B6C0CC]">{eur(r.employerSodra)}</span></div>
            <div className="flex justify-between text-[12.5px]"><span className="text-[#7E8997]">Total cost to Valida</span><span className="font-semibold tabular-nums text-[#B6C0CC]">{eur(r.totalEmployerCost)}</span></div>
          </div>
          {emp.payType === "hourly" && (
            <p className="mt-2.5 text-[11.5px] leading-relaxed text-[#7E8997]">
              Average month = {emp.hoursPerWeek} h/week × 52 ÷ 12 = {averageMonthlyHours(emp.hoursPerWeek ?? 0)} h (gross from the unrounded average). Actual months use recorded timesheet hours.
            </p>
          )}
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#16212D] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#B6C0CC] ring-1 ring-[#BED2E6]/8">
            <Icon name="shield" size={14} className="mt-0.5 shrink-0 text-[#087EF7]" />
            Changing salary or IBAN requires a second approver (four-eyes) and is written to the audit log with before/after values.
          </div>
        </div>
      )}

      {tab === "pay" && (
        <div>
          {myExpected.length === 0 ? (
            <p className="py-4 text-[13px] leading-relaxed text-[#7E8997]">
              No locked payroll run includes this employee yet. Payment history appears here as soon as a run covering them is locked — with the bank match for each payment.
            </p>
          ) : (
            <div className="divide-y divide-[#BED2E6]/8">
              {[...myExpected].reverse().map((p) => {
                const run = runs.find((x) => x.id === p.runId);
                const line = run?.lines.find((l) => l.employeeId === emp.id);
                return (
                  <div key={p.reference} className="py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13.5px] font-semibold text-[#F4F7FA]">{periodLabel(p.period)}</span>
                      <span className="ml-auto">{payStatus(p.period)}</span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-3 gap-2 text-[12px]">
                      <span className="text-[#7E8997]">Gross<br /><b className="text-[13px] tabular-nums text-[#F4F7FA]">{eur(line?.result.gross ?? 0)}</b></span>
                      <span className="text-[#7E8997]">Net<br /><b className="text-[13px] tabular-nums text-[#F4F7FA]">{eur(p.amount)}</b></span>
                      <span className="text-[#7E8997]">Pay date<br /><b className="text-[13px] text-[#F4F7FA]">{fmtDate(p.payDate)}</b></span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-[#7E8997]">{p.reference}</div>
                  </div>
                );
              })}
            </div>
          )}
          <Link href="/payslips" className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#66B3FF] hover:underline">
            View payslips <Icon name="arrow" size={14} />
          </Link>
        </div>
      )}

      {tab === "leave" && (
        <div>
          <div className="mb-3 grid grid-cols-4 gap-2 text-center">
            {[
              ["Entitlement", bal.entitlement], ["Used", bal.used], ["Pending", bal.pending], ["Remaining", bal.remaining],
            ].map(([label, v]) => (
              <div key={label as string} className="rounded-xl bg-[#121B25] px-2 py-2.5 ring-1 ring-[#BED2E6]/8">
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">{label}</div>
                <div className="mt-0.5 font-display text-[17px] font-semibold text-[#F4F7FA]">{v}</div>
              </div>
            ))}
          </div>
          <p className="mb-3 text-[11.5px] text-[#7E8997]">Entitlement shown is the 20-working-day statutory minimum; individual contracts can grant more.</p>
          {mine.length === 0 ? (
            <p className="py-2 text-[13px] text-[#7E8997]">No leave requests recorded.</p>
          ) : (
            <div className="divide-y divide-[#BED2E6]/8">
              {[...mine].reverse().map((x) => (
                <div key={x.id} className="flex flex-wrap items-center gap-2.5 py-2.5 text-[12.5px]">
                  <Pill tone={x.type === "annual" ? "blue" : x.type === "sick" ? "amber" : "slate"}>{LEAVE_TYPE_LABEL[x.type]}</Pill>
                  <span className="text-[#B6C0CC]">{fmtDate(x.startDate)} → {fmtDate(x.endDate)} · {workingDaysBetween(x.startDate, x.endDate)} working days</span>
                  <span className="ml-auto"><StatusPill status={x.status} /></span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
