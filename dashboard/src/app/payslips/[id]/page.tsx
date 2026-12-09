"use client";
import { use, useEffect, useRef } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { eur, periodLabel, maskIban } from "@/lib/format";
import { Card, GhostButton, Icon, Restricted } from "@/components/ui";

/* The payslip is a printed legal document: it stays a light "paper" sheet on
   the dark canvas. Paper branding uses the official BLACK logo master and the
   official accent; ink is the brand canvas colour (#05070A). */
function Line({ label, value, bold = false, muted = false, accent = false }: {
  label: string; value: string; bold?: boolean; muted?: boolean; accent?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-[7px]">
      <span className={`text-sm ${muted ? "text-[#7E8997]" : "text-[#05070A]/75"} ${bold ? "font-semibold text-[#05070A]" : ""}`}>{label}</span>
      <span className={`whitespace-nowrap text-right font-mono text-sm ${bold ? "font-semibold" : "font-medium"} ${accent ? "text-[#087EF7]" : "text-[#05070A]"}`}>{value}</span>
    </div>
  );
}

export default function PayslipDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { runs, employees, user, logAudit } = useStore();
  const logged = useRef(false);

  // PS-YYYY-MM-EMP001
  const m = id.match(/^PS-(\d{4}-\d{2})-(EMP\d+)$/);
  const period = m?.[1] ?? "";
  const employeeId = m?.[2] ?? "";
  const run = runs.find((r) => r.period === period && (r.status === "approved" || r.status === "locked"));
  const line = run?.lines.find((l) => l.employeeId === employeeId);
  const emp = employees.find((e) => e.id === employeeId);
  // Self-service: an employee may open only their own payslip — even by direct URL.
  const forbidden = user?.role === "Employee" && user.employeeId !== employeeId;

  useEffect(() => {
    if (run && line && emp && !logged.current && !forbidden) {
      logged.current = true;
      logAudit("PAYSLIP_VIEWED", `Payslip ${id} (${emp.firstName} ${emp.lastName}, ${periodLabel(period)}) viewed by ${user?.name ?? "unknown"}.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, line, emp]);

  if (forbidden) return <Restricted what="This payslip" />;

  if (!run || !line || !emp) {
    return (
      <Card className="p-10 text-center">
        <p className="font-semibold text-[#F4F7FA]">Payslip not found</p>
        <p className="mt-1 text-sm text-[#B6C0CC]">It may belong to a run that has not been approved yet.</p>
        <Link href="/payslips" className="mt-3 inline-block text-sm font-semibold text-[#66B3FF] hover:underline">← Back to payslips</Link>
      </Card>
    );
  }

  const r = line.result;
  const held = emp.status === "cross-border-unresolved";
  const gpmRateNote = "Progressive 20% / 25% / 32% on annual taxable income";

  return (
    <div className="mx-auto max-w-[760px]">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link href="/payslips" className="text-[13px] font-semibold text-[#66B3FF] hover:underline">← All payslips</Link>
        <GhostButton onClick={() => window.print()}><Icon name="printer" size={16} /> Print / Save PDF</GhostButton>
      </div>

      {held && (
        <div className="mb-4 flex items-start gap-3 rounded-2xl bg-[#E8B34D]/10 px-5 py-4 text-sm leading-relaxed text-[#E8B34D] ring-1 ring-[#E8B34D]/25 print:hidden">
          <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-[#E8B34D]" />
          <span><b>Held — Cross-Border Unresolved.</b> This is an <b>illustrative calculation</b> under standard Lithuanian rules. It is <b>not a final payslip</b> and must not be issued until management confirms the applicable tax/social-security regime for work performed from Canada.</span>
        </div>
      )}

      {/* Paper sheet */}
      <div className="print-area overflow-hidden rounded-2xl bg-white text-[#05070A] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)] ring-1 ring-[#BED2E6]/25">
        {/* header — official black logo master on paper */}
        <div className="px-7 pt-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            {/* Official Valida logo master (black on light) — intact, never redrawn */}
            <img src="/brand/valida-logo-black.png" alt="VALIDA" className="h-[84px] w-auto" />
            <div className="shrink-0 text-right max-sm:w-full">
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Payslip No.</div>
              <div className="mt-0.5 font-mono text-[15px] font-semibold">{id}</div>
              <div className="mt-1 text-[12px] text-[#7E8997]">{periodLabel(period)} · RuleSet {run.ruleSetId} v{r.ruleSetVersion}</div>
            </div>
          </div>
          <p className="mt-3 text-[12px] text-[#7E8997]">Darbo užmokesčio lapelis · Payslip — issued monthly under Art. 148 of the Labour Code of the Republic of Lithuania</p>
        </div>
        <div className="mt-5 h-[3px] bg-[#087EF7]" />

        <div className="px-7 py-6">
          {/* parties */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-[#BED2E6]/15 p-4 ring-1 ring-[#BED2E6]/50">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Employee</div>
              <div className="mt-1.5 font-semibold text-[#05070A]">{emp.firstName} {emp.lastName}</div>
              <div className="text-[13px] text-[#05070A]/65">{emp.title} · {emp.department}</div>
              <div className="mt-1 font-mono text-[12px] text-[#7E8997]">{maskIban(emp.iban)}</div>
            </div>
            <div className="rounded-xl bg-[#BED2E6]/15 p-4 ring-1 ring-[#BED2E6]/50">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Engagement</div>
              <div className="mt-1.5 text-[13px] leading-relaxed text-[#05070A]/75">
                {emp.contractType === "indefinite" ? "Indefinite contract" : "Fixed-term contract"} ·
                {emp.payType === "hourly" ? <> {eur(emp.hourlyRate ?? 0)}/hr, {emp.hoursPerWeek} h/week</> : <> {eur(emp.monthlySalary ?? 0)}/month</>}
                {line.hoursWorked != null && <><br />Hours this period: <b>{line.hoursWorked}</b> (overtime shown separately when applicable)</>}
              </div>
            </div>
          </div>

          {/* earnings */}
          <h3 className="mb-1 mt-6 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Earnings</h3>
          <div className="divide-y divide-[#BED2E6]/40 border-y border-[#BED2E6]/40">
            <Line label={emp.payType === "hourly" ? `Salary — ${line.hoursWorked} h × ${eur(emp.hourlyRate ?? 0)}` : "Monthly salary"} value={eur(r.gross)} />
            <Line label="Gross pay (Bruto)" value={eur(r.gross)} bold />
          </div>

          <h3 className="mb-1 mt-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Deductions</h3>
          <div className="divide-y divide-[#BED2E6]/40 border-y border-[#BED2E6]/40">
            <Line label="NPD — tax-free allowance applied" value={r.npd ? `− ${eur(r.npd)} of taxable income` : "Not applied"} muted={!r.npd} />
            <Line label={`GPM — income tax (${gpmRateNote})`} value={`− ${eur(r.gpm)}`} />
            <Line label="Sodra — pension insurance VSD (12.52%)" value={`− ${eur(r.sodraVsd)}`} />
            <Line label="Sodra — health insurance PSD (6.98%)" value={`− ${eur(r.sodraPsd)}`} />
            {r.sodraPillarII > 0 && <Line label="Sodra — pillar II pension (3.00%)" value={`− ${eur(r.sodraPillarII)}`} />}
            <Line label="Total deductions" value={`− ${eur(r.gpm + r.sodraEmployee)}`} bold />
          </div>

          {/* net */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#05070A] px-5 py-4 text-[#F4F7FA]">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B6C0CC]">Net pay (Neto) — to employee account</div>
              <div className="mt-0.5 text-[12px] text-[#B6C0CC]">Payment reference: <span className="font-mono text-[#F4F7FA]">{line.paymentReference}</span></div>
            </div>
            <div className="text-[30px] font-semibold leading-none">{eur(r.net)}</div>
          </div>

          {/* employer block */}
          <h3 className="mb-1 mt-6 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Employer costs (information)</h3>
          <div className="divide-y divide-[#BED2E6]/40 border-y border-[#BED2E6]/40">
            <Line label={`Sodra — employer contribution (${(r.employerRate * 100).toFixed(2)}%)`} value={eur(r.employerSodra)} />
            <Line label="Total cost of this employee to Valida" value={eur(r.totalEmployerCost)} bold />
          </div>

          <p className="mt-6 text-[11.5px] leading-relaxed text-[#7E8997]">
            Calculated automatically by the Valida payroll engine under Tax Rule Register {run.ruleSetId} v{r.ruleSetVersion} (VMI / Sodra 2026 published rates).
            Every figure above is traceable to the contract, the recorded hours and the rule version shown. If anything looks wrong, contact the Managing Director —
            discrepancies are corrected in an adjustment run, never by editing this document. This payslip view has been recorded in the audit log.
          </p>
        </div>
      </div>

      {/* Formula breakdown — every figure on the paper, traced (Stripe pattern) */}
      <div className="mt-4 rounded-2xl bg-[#121B25] p-5 ring-1 ring-[#BED2E6]/10 print:hidden">
        <h2 className="font-display text-[15px] font-semibold text-[#F4F7FA]">How this net was calculated</h2>
        <p className="mt-0.5 text-[12.5px] text-[#7E8997]">The same decomposition the payroll engine computed — no figure on the payslip is unexplained.</p>
        <div className="mt-3 space-y-1.5 font-mono text-[12.5px] leading-relaxed text-[#B6C0CC]">
          <div className="flex justify-between gap-3"><span>Gross pay</span><span className="tabular-nums text-[#F4F7FA]">{eur(r.gross)}</span></div>
          <div className="flex justify-between gap-3"><span>− NPD (tax-free allowance{emp.npdRequested ? ", on written request" : " — not applied"})</span><span className="tabular-nums">{eur(r.npd)}</span></div>
          <div className="flex justify-between gap-3 border-t border-dashed border-[#BED2E6]/15 pt-1.5"><span>= Taxable income</span><span className="tabular-nums font-semibold text-[#F4F7FA]">{eur(r.taxableIncome)}</span></div>
          <div className="flex justify-between gap-3"><span>− GPM (progressive 20/25/32% on annual taxable income)</span><span className="tabular-nums">{eur(r.gpm)}</span></div>
          <div className="flex justify-between gap-3"><span>− Sodra VSD 12.52% × {eur(r.sodraBase)} base</span><span className="tabular-nums">{eur(r.sodraVsd)}</span></div>
          <div className="flex justify-between gap-3"><span>− Sodra PSD 6.98% × {eur(r.sodraBase)} base</span><span className="tabular-nums">{eur(r.sodraPsd)}</span></div>
          {r.sodraPillarII > 0 && <div className="flex justify-between gap-3"><span>− Pillar II 3.00%</span><span className="tabular-nums">{eur(r.sodraPillarII)}</span></div>}
          <div className="flex justify-between gap-3 border-t border-dashed border-[#BED2E6]/15 pt-1.5"><span>= Net pay</span><span className="tabular-nums font-semibold text-[#39C993]">{eur(r.net)}</span></div>
          <div className="flex justify-between gap-3 pt-1"><span>+ Employer Sodra {(r.employerRate * 100).toFixed(2)}% (company cost, not a deduction)</span><span className="tabular-nums">{eur(r.employerSodra)}</span></div>
          <div className="flex justify-between gap-3"><span>= Total cost to Valida</span><span className="tabular-nums font-semibold text-[#F4F7FA]">{eur(r.totalEmployerCost)}</span></div>
        </div>
      </div>
    </div>
  );
}
