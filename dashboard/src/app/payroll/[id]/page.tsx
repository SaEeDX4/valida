"use client";
import { use, useState } from "react";
import Link from "next/link";
import { useStore, runTotals } from "@/lib/store";
import { eur, periodLabel, fmtDate } from "@/lib/format";
import { approvedLeaveInPeriod, workingDaysBetween, LEAVE_TYPE_LABEL } from "@/lib/leave";
import { Card, StatusPill, PrimaryButton, GhostButton, Icon, Avatar, Pill, Restricted } from "@/components/ui";

export default function RunDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { runs, employees, user, approveRun, lockRun, leaveRequests } = useStore();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const run = runs.find((r) => r.id === id);

  if (user?.role === "Employee") return <Restricted what="Payroll runs" />;

  if (!run) {
    return (
      <Card className="p-10 text-center">
        <p className="font-semibold text-[#F4F7FA]">Payroll run not found</p>
        <Link href="/payroll" className="mt-2 inline-block text-sm font-semibold text-[#66B3FF] hover:underline">← Back to payroll runs</Link>
      </Card>
    );
  }

  const t = runTotals(run);
  const empById = (eid: string) => employees.find((e) => e.id === eid);
  const isCreator = user?.id === run.createdBy;

  const doApprove = () => {
    const res = approveRun(run.id);
    if (!res.ok) { setError(res.error ?? "Approval failed."); setNotice(null); }
    else { setError(null); setNotice(`Approved by ${user?.name}. The run can now be locked.`); }
  };

  return (
    <div>
      <Link href="/payroll" className="mb-4 inline-block text-[13px] font-semibold text-[#66B3FF] hover:underline">← All payroll runs</Link>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="text-[26px] font-semibold tracking-tight text-[#F4F7FA]">{periodLabel(run.period)} payroll</h1>
        <StatusPill status={run.status} />
        <Pill tone="slate">RuleSet {run.ruleSetId}</Pill>
      </div>
      <p className="-mt-3 mb-5 text-sm text-[#B6C0CC]">
        Created by {run.createdByName}
        {run.approvedByName && <> · Approved by {run.approvedByName}</>}
        {run.lockedAt && <> · Locked {new Date(run.lockedAt).toLocaleString("en-GB")}</>}
        {" "}· Payment is made manually in Revolut using the reference on each line.
      </p>

      {/* stepper */}
      <div className="mb-5 flex items-center gap-2 text-[12px] font-semibold">
        {["Calculated", "Approved", "Locked"].map((step, i) => {
          const reached = run.status === "locked" || (run.status === "approved" && i <= 1) || (run.status === "calculated" && i === 0);
          return (
            <div key={step} className="flex items-center gap-2">
              <span className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 ring-1 ring-inset ${reached ? "bg-[#087EF7] text-[#F4F7FA] ring-[#087EF7]" : "bg-[#0E151D] text-[#7E8997] ring-[#BED2E6]/20"}`}>
                {reached && i > 0 ? <Icon name="check" size={12} /> : <span>{i + 1}</span>} {step}
              </span>
              {i < 2 && <span className="h-px w-6 bg-[#BED2E6]/25" />}
            </div>
          );
        })}
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-[#FF667C]/10 px-4 py-3.5 text-sm text-[#FF667C] ring-1 ring-[#FF667C]/25">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" /> {error}
        </div>
      )}
      {notice && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-[#39C993]/10 px-4 py-3.5 text-sm text-[#39C993] ring-1 ring-[#39C993]/25">
          <Icon name="check" size={16} className="mt-0.5 shrink-0" /> {notice}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="nice-scroll overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#BED2E6]/8 bg-[#16212D] text-[11px] uppercase tracking-[0.12em] text-[#7E8997]">
                <th className="px-5 py-3.5 font-semibold">Employee</th>
                <th className="px-3 py-3.5 text-right font-semibold">Hours</th>
                <th className="px-3 py-3.5 text-right font-semibold">Gross</th>
                <th className="px-3 py-3.5 text-right font-semibold">NPD</th>
                <th className="px-3 py-3.5 text-right font-semibold">GPM</th>
                <th className="px-3 py-3.5 text-right font-semibold">Sodra (ee)</th>
                <th className="px-3 py-3.5 text-right font-semibold">Net pay</th>
                <th className="px-3 py-3.5 text-right font-semibold">Sodra (er)</th>
                <th className="px-5 py-3.5 font-semibold">Pay reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#BED2E6]/10">
              {run.lines.map((line, i) => {
                const emp = empById(line.employeeId);
                const r = line.result;
                return (
                  <tr key={line.employeeId} className="transition hover:bg-[#16212D]/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={emp ? `${emp.firstName} ${emp.lastName}` : "?"} idx={i} size={32} />
                        <div>
                          <div className="font-semibold text-[#F4F7FA]">{emp?.firstName} {emp?.lastName}</div>
                          {emp?.status === "cross-border-unresolved" && <div className="text-[11px] font-semibold text-[#E8B34D]">Held — cross-border unresolved</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right text-[#B6C0CC]">{line.hoursWorked ?? "—"}</td>
                    <td className="px-3 py-3.5 text-right font-medium">{eur(r.gross)}</td>
                    <td className="px-3 py-3.5 text-right text-[#B6C0CC]">{r.npd ? eur(r.npd) : "—"}</td>
                    <td className="px-3 py-3.5 text-right text-[#B6C0CC]">{eur(r.gpm)}</td>
                    <td className="px-3 py-3.5 text-right text-[#B6C0CC]">{eur(r.sodraEmployee)}</td>
                    <td className="px-3 py-3.5 text-right font-semibold text-[#087EF7]">{eur(r.net)}</td>
                    <td className="px-3 py-3.5 text-right text-[#B6C0CC]">{eur(r.employerSodra)}</td>
                    <td className="px-5 py-3.5 font-mono text-[11.5px] text-[#B6C0CC]">{line.paymentReference}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#BED2E6]/10 bg-[#16212D] font-semibold text-[#F4F7FA]">
                <td className="px-5 py-3.5">Totals</td>
                <td />
                <td className="px-3 py-3.5 text-right">{eur(t.gross)}</td>
                <td />
                <td className="px-3 py-3.5 text-right">{eur(t.gpm)}</td>
                <td className="px-3 py-3.5 text-right">{eur(t.sodraEmployee)}</td>
                <td className="px-3 py-3.5 text-right text-[#087EF7]">{eur(t.net)}</td>
                <td className="px-3 py-3.5 text-right">{eur(t.employerSodra)}</td>
                <td className="px-5 py-3.5 text-right text-[12px] font-semibold text-[#B6C0CC]">Cost {eur(t.totalCost)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      {/* Approved leave overlapping this period — noted only, pay unchanged */}
      {(() => {
        const notes = approvedLeaveInPeriod(leaveRequests, run.period);
        if (notes.length === 0) return null;
        return (
          <Card className="mt-4 p-5">
            <div className="mb-2 flex items-center gap-2">
              <Icon name="sun" size={16} className="text-[#66B3FF]" />
              <h2 className="text-[14.5px] font-semibold text-[#F4F7FA]">Leave in this period</h2>
              <Pill tone="slate">Noted only — pay unchanged in this phase</Pill>
            </div>
            <div className="divide-y divide-[#BED2E6]/10">
              {notes.map((r) => {
                const emp = empById(r.employeeId);
                return (
                  <div key={r.id} className="flex flex-wrap items-center gap-2 py-2.5 text-[13px]">
                    <span className="font-semibold text-[#F4F7FA]">{emp ? `${emp.firstName} ${emp.lastName}` : r.employeeId}</span>
                    <span className="text-[#B6C0CC]">
                      approved {LEAVE_TYPE_LABEL[r.type].toLowerCase()} · {fmtDate(r.startDate)} → {fmtDate(r.endDate)} · {workingDaysBetween(r.startDate, r.endDate)} working days
                    </span>
                    <span className="text-[#7E8997]">— recorded for information; no automatic leave-pay adjustment is applied.</span>
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })()}

      {/* actions */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {run.status === "calculated" && (
          <>
            <PrimaryButton onClick={doApprove} disabled={isCreator}>
              <Icon name="check" size={16} /> Approve run
            </PrimaryButton>
            {isCreator
              ? <span className="text-[13px] text-[#B6C0CC]">You created this run — <b>four-eyes</b> requires a different approver. Use the role switcher (sign out, enter as Finance or the MD) to approve.</span>
              : <span className="text-[13px] text-[#B6C0CC]">Approving confirms the figures above were reviewed against RuleSet {run.ruleSetId}.</span>}
          </>
        )}
        {run.status === "approved" && (
          <>
            <PrimaryButton onClick={() => { lockRun(run.id); setNotice("Run locked. Payslips are now final for this period."); }}>
              <Icon name="lock" size={15} /> Lock run & issue payslips
            </PrimaryButton>
            <span className="text-[13px] text-[#B6C0CC]">Locking is irreversible — corrections go into an adjustment run.</span>
          </>
        )}
        {run.status === "locked" && (
          <>
            <GhostButton onClick={() => (window.location.href = "/payslips")}>
              <Icon name="file" size={16} /> View issued payslips
            </GhostButton>
            <span className="text-[13px] text-[#B6C0CC]">This run is final. GPM313 + SAM filings are due by the 15th of next month — generate them on the <Link href="/filings" className="font-semibold text-[#66B3FF] hover:underline">Filings page</Link>.</span>
          </>
        )}
      </div>
    </div>
  );
}
