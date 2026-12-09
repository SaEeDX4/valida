"use client";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { leaveBalance, LEAVE_TYPE_LABEL, workingDaysBetween } from "@/lib/leave";
import { eur, periodLabel, payslipId, maskIban, fmtDate } from "@/lib/format";
import { Card, Pill, StatusPill, Icon } from "@/components/ui";

/**
 * Employee self-service home ("My space"). Everything on this screen is
 * filtered to the signed-in employee's own record — no other employee's
 * name, figure or document appears here, by construction.
 */
export default function MySpace() {
  const { user, employees, runs, leaveRequests, bank } = useStore();
  const emp = employees.find((e) => e.id === user?.employeeId);
  if (!user || !emp) return null;

  // Bank confirmation for this employee's own payments only — computed from
  // the same reconciliation the Bank page uses (locked runs vs bank ledger).
  const bankStatusFor = (reference: string, amount: number): { label: string; tone: "green" | "amber" | "red" | "slate" } => {
    const tx = bank.transactions.find((t) => t.reference === reference);
    if (!tx) return { label: "Not yet seen in the bank", tone: "amber" };
    if (tx.state === "declined" || tx.state === "failed") return { label: "Payment failed — contact the MD", tone: "red" };
    if (tx.state === "pending" || tx.state === "created") return { label: "Payment on its way", tone: "amber" };
    const paid = Math.abs(tx.legs.filter((l) => l.amount < 0).reduce((a, l) => a + l.amount, 0));
    if (Math.abs(paid - amount) > 0.005) return { label: `Bank shows ${eur(paid)} — differs from payslip`, tone: "red" };
    return { label: "Confirmed in the bank", tone: "green" };
  };

  const issued = runs
    .filter((r) => r.status === "approved" || r.status === "locked")
    .sort((a, b) => b.period.localeCompare(a.period));
  const myLine = (runId: string) => runs.find((r) => r.id === runId)?.lines.find((l) => l.employeeId === emp.id);
  const latestRun = issued.find((r) => r.lines.some((l) => l.employeeId === emp.id));
  const latestLine = latestRun ? myLine(latestRun.id) : undefined;
  const held = emp.status === "cross-border-unresolved";

  const year = new Date().getFullYear();
  const bal = leaveBalance(emp.id, leaveRequests, year);
  const myRequests = leaveRequests.filter((r) => r.employeeId === emp.id).slice(-3).reverse();

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#F4F7FA]">My space</h1>
          <p className="mt-1 text-sm text-[#B6C0CC]">
            {emp.firstName} {emp.lastName} · {emp.title} · {emp.id} — your payslips, leave, contract and payments. Only yours.
          </p>
        </div>
        <Pill tone="blue"><Icon name="shield" size={12} />Self-service — own data only</Pill>
      </div>

      {held && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-[#E8B34D]/10 px-4 py-3.5 text-[13px] leading-relaxed text-[#E8B34D] ring-1 ring-[#E8B34D]/25">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
          <span><b>Your payslip status: Held — Cross-Border Unresolved.</b> Figures below are an illustrative calculation under standard Lithuanian rules. A final payslip is issued once management confirms the tax/social-security regime for work performed from Canada.</span>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        {/* Latest payslip */}
        <Card className="relative overflow-hidden p-5">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#087EF7] to-[#66B3FF]" />
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#F4F7FA]">My latest payslip</h2>
            {latestRun && <Pill tone="slate">{periodLabel(latestRun.period)}</Pill>}
          </div>
          {latestRun && latestLine ? (
            <>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Net pay</div>
                  <div className="mt-1 text-[30px] font-semibold leading-none text-[#087EF7]">{eur(latestLine.result.net)}</div>
                </div>
                <div className="text-right text-[12.5px] text-[#B6C0CC]">
                  <div>Gross {eur(latestLine.result.gross)}</div>
                  <div className="mt-0.5 font-mono text-[11.5px] text-[#7E8997]">{latestLine.paymentReference}</div>
                </div>
              </div>
              <Link href={`/payslips/${payslipId(latestRun.period, emp.id)}`} className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#66B3FF] hover:underline">
                Open the full payslip <Icon name="arrow" size={14} />
              </Link>
            </>
          ) : (
            <p className="mt-4 text-sm leading-relaxed text-[#B6C0CC]">No payslip has been issued yet. Payslips appear here as soon as a payroll run for you is approved.</p>
          )}
        </Card>

        {/* Leave */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#F4F7FA]">My leave</h2>
            <Link href="/leave" className="text-[13px] font-semibold text-[#66B3FF] hover:underline">Request leave →</Link>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-[26px] font-semibold leading-none text-[#F4F7FA]">{bal.remaining}</span>
            <span className="text-[12.5px] text-[#7E8997]">of {bal.entitlement} annual-leave days left in {year} · used {bal.used} · pending {bal.pending}</span>
          </div>
          <div className="mt-3 divide-y divide-[#BED2E6]/10">
            {myRequests.length === 0 && <p className="py-2 text-[13px] text-[#7E8997]">No requests yet.</p>}
            {myRequests.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="text-[13px]">
                  <span className="font-semibold text-[#F4F7FA]">{LEAVE_TYPE_LABEL[r.type]}</span>
                  <span className="text-[#B6C0CC]"> · {fmtDate(r.startDate)} → {fmtDate(r.endDate)} ({workingDaysBetween(r.startDate, r.endDate)} wd)</span>
                </div>
                <StatusPill status={r.status} />
              </div>
            ))}
          </div>
        </Card>

        {/* Contract summary */}
        <Card className="p-5">
          <h2 className="mb-2 text-[15px] font-semibold text-[#F4F7FA]">My contract</h2>
          <div className="divide-y divide-[#BED2E6]/10 text-sm">
            {[
              ["Contract type", emp.contractType === "indefinite" ? "Indefinite (neterminuota)" : "Fixed-term (terminuota)"],
              ["Start date", fmtDate(emp.startDate)],
              ["Pay basis", emp.payType === "hourly" ? `${eur(emp.hourlyRate ?? 0)}/hour · ${emp.hoursPerWeek} h/week` : `${eur(emp.monthlySalary ?? 0)} / month`],
              ["Department", `${emp.department} · ${emp.title}`],
              ["NPD", emp.npdRequested ? "Applied — written request on file" : "Not applied (no written request)"],
              ["Pillar II pension", emp.pillarII ? "Elected (+3.00%)" : "Not elected"],
              ["Tax residency", emp.taxResidency],
              ["Work country", emp.workCountry],
              ["IBAN (masked)", maskIban(emp.iban)],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-4 py-2.5">
                <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">{k}</span>
                <span className="text-right font-medium text-[#F4F7FA]">{v}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Payment history */}
        <Card className="p-5">
          <h2 className="mb-1 text-[15px] font-semibold text-[#F4F7FA]">My payment history</h2>
          <p className="mb-2 text-[12.5px] text-[#7E8997]">From approved and locked runs. Payment itself is made manually by the company in Revolut, using the reference shown.</p>
          {issued.length === 0 ? (
            <p className="py-4 text-sm text-[#7E8997]">No payments recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#BED2E6]/10">
              {issued.map((run) => {
                const line = myLine(run.id);
                if (!line) return null;
                const bs = run.status === "locked" ? bankStatusFor(line.paymentReference, line.result.net) : null;
                return (
                  <div key={run.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-[130px] flex-1">
                      <div className="text-sm font-semibold text-[#F4F7FA]">{periodLabel(run.period)}</div>
                      <div className="font-mono text-[11.5px] text-[#7E8997]">{line.paymentReference}</div>
                      {bs && <div className="mt-1"><Pill tone={bs.tone}>{bs.label}</Pill></div>}
                    </div>
                    <StatusPill status={run.status} />
                    <div className="text-right">
                      <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Net</div>
                      <div className="font-semibold text-[#F4F7FA]">{eur(line.result.net)}</div>
                    </div>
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
