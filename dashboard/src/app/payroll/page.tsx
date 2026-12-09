"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore, runTotals } from "@/lib/store";
import { eur, currentPeriod, periodLabel } from "@/lib/format";
import { Card, PageHeader, StatusPill, PrimaryButton, Icon, Restricted } from "@/components/ui";

export default function PayrollPage() {
  const { runs, createRun, user } = useStore();
  const router = useRouter();
  // Payroll runs contain every employee's figures — admin roles only.
  if (user?.role === "Employee") return <Restricted what="Payroll runs" />;
  const period = currentPeriod();
  const existing = runs.find((r) => r.period === period);

  return (
    <div>
      <PageHeader
        title="Payroll Runs"
        sub="One run per month: the system calculates, a second person approves (four-eyes), then the run locks and payslips are issued."
        action={
          existing ? undefined : (
            <PrimaryButton onClick={() => { const run = createRun(period); router.push(`/payroll/${run.id}`); }}>
              <Icon name="wallet" size={16} /> Create {periodLabel(period)} run
            </PrimaryButton>
          )
        }
      />

      {runs.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#087EF7]/8 text-[#087EF7]">
            <Icon name="wallet" size={26} />
          </div>
          <h2 className="text-lg font-semibold text-[#F4F7FA]">No payroll runs yet</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[#B6C0CC]">
            Create the {periodLabel(period)} run — the engine calculates every employee under RuleSet LT-2026,
            ready for review and a second-person approval.
          </p>
          <PrimaryButton className="mt-5" onClick={() => { const run = createRun(period); router.push(`/payroll/${run.id}`); }}>
            <Icon name="wallet" size={16} /> Create {periodLabel(period)} run
          </PrimaryButton>
        </Card>
      ) : (
        <div className="space-y-3">
          {[...runs].reverse().map((run) => {
            const t = runTotals(run);
            return (
              <Link key={run.id} href={`/payroll/${run.id}`} className="block">
                <Card className="group p-5 transition hover:-translate-y-[1px] hover:shadow-[0_16px_36px_-16px_rgba(0,0,0,0.3)]">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#16212D] to-[#087EF7] text-[#F4F7FA] shadow-md">
                      <Icon name="wallet" size={21} />
                    </div>
                    <div className="min-w-[170px] flex-1">
                      <div className="flex items-center gap-2.5">
                        <span className="text-[16px] font-semibold text-[#F4F7FA] group-hover:underline">{periodLabel(run.period)}</span>
                        <StatusPill status={run.status} />
                      </div>
                      <div className="mt-0.5 text-[12.5px] text-[#7E8997]">
                        {run.id} · {run.lines.length} employees · created by {run.createdByName}
                        {run.approvedByName && <> · approved by {run.approvedByName}</>}
                      </div>
                    </div>
                    <div className="flex gap-7 text-right">
                      <div><div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Gross</div><div className="mt-0.5 font-semibold text-[#F4F7FA]">{eur(t.gross)}</div></div>
                      <div><div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Net pay</div><div className="mt-0.5 font-semibold text-[#087EF7]">{eur(t.net)}</div></div>
                      <div className="hidden sm:block"><div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Total cost</div><div className="mt-0.5 font-semibold text-[#F4F7FA]">{eur(t.totalCost)}</div></div>
                    </div>
                    <Icon name="arrow" size={17} className="text-[#B6C0CC] transition group-hover:translate-x-0.5 group-hover:text-[#087EF7]" />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-[#BED2E6]/[0.035] px-4 py-3.5 text-[12.5px] leading-relaxed text-[#B6C0CC] ring-1 ring-[#BED2E6]/8">
        <Icon name="scale" size={15} className="mt-0.5 shrink-0 text-[#087EF7]" />
        <span><b className="text-[#F4F7FA]">How a run flows:</b> Calculate → Review (per-employee gross-to-net) → Approve by a <b>different</b> person than the creator (four-eyes) → Lock. A locked run can never be edited — corrections happen in an adjustment run, so the audit trail stays clean.</span>
      </div>
    </div>
  );
}
