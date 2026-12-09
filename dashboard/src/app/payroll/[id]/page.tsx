"use client";
import React, { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useStore, runTotals, expectedPayments, type PayrollRun } from "@/lib/store";
import { eur, periodLabel, fmtDate } from "@/lib/format";
import { filingDeadlineForPeriod } from "@/lib/filings";
import { previousRun, computeVariances, unexplainedFlags, changeLog, fundingState, lifecycleLabel } from "@/lib/runReview";
import { reconcilePayroll, type ExpectedPayment } from "@/lib/bank";
import { Card, Pill, PrimaryButton, GhostButton, Icon, Avatar, Dialog, TH, THR, TD, TDR, ROW, Restricted, INPUT } from "@/components/ui";
import { useToast, CopyButton } from "@/components/Toast";

const STEPS = ["Prepare", "Review", "Approve & fund"] as const;

function payDateOf(period: string): Date {
  const [y, m] = period.split("-").map(Number);
  return new Date(y, m, 0);
}

export default function RunDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const store = useStore();
  const { runs, employees, user, bank, leaveRequests, audit } = store;
  const toast = useToast();
  const run = runs.find((r) => r.id === id);
  const [step, setStep] = useState(0);
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [confirmLock, setConfirmLock] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Land on the step that matches the run's state.
  useEffect(() => {
    if (run) setStep(run.status === "calculated" ? 0 : 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run?.id]);

  const prev = useMemo(() => (run ? previousRun(runs, run) : undefined), [runs, run]);
  const flags = useMemo(() => (run ? computeVariances(run, prev, employees) : []), [run, prev, employees]);
  const unexplained = useMemo(() => (run ? unexplainedFlags(run, flags) : []), [run, flags]);
  const changes = useMemo(() => (run ? changeLog(run, prev, employees, leaveRequests) : []), [run, prev, employees, leaveRequests]);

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
  const funding = fundingState(run, bank);
  const payDate = payDateOf(run.period);
  const deadline = filingDeadlineForPeriod(run.period);
  const life = lifecycleLabel(run, bank);
  const editable = run.status === "calculated";
  const runEvents = audit.filter((a) => a.detail.includes(run.id)).slice(-6).reverse();

  const doApprove = () => {
    const res = store.approveRun(run.id);
    setConfirmApprove(false);
    if (!res.ok) { setError(res.error ?? "Approval failed."); }
    else { setError(null); toast.show(`${run.id} approved by ${user?.name}. Approval is bound to figures hash ${store.runs.find((r) => r.id === run.id)?.figuresHash ?? ""}.`); }
  };
  const doLock = () => {
    store.lockRun(run.id);
    setConfirmLock(false);
    toast.show(`${run.id} locked. Payslips are issued and filings can now be generated.`, { actionLabel: "View payslips", onAction: () => { window.location.href = "/payslips"; } });
  };

  return (
    <div>
      <Link href="/payroll" className="mb-4 inline-block text-[13px] font-semibold text-[#66B3FF] hover:underline">← All payroll runs</Link>

      <div className="mb-1 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-[22px] font-semibold tracking-tight text-[#F4F7FA]">{periodLabel(run.period)} payroll{run.offCycle ? " — off-cycle" : ""}</h1>
        <Pill tone={life.tone}>{life.label}</Pill>
        <Pill tone="slate">RuleSet {run.ruleSetId}</Pill>
        {run.figuresHash && <Pill tone="slate">Figures hash {run.figuresHash}</Pill>}
      </div>
      <p className="mb-5 text-[13px] text-[#B6C0CC]">
        Created by {run.createdByName}
        {run.approvedByName && <> · Approved by {run.approvedByName}</>}
        {run.lockedAt && <> · Locked {new Date(run.lockedAt).toLocaleString("en-GB")}</>}
        {" "}· Salaries are paid manually in Revolut using the reference on each line; the Bank page reconciles them.
      </p>

      {/* Stepper */}
      <div className="mb-5 flex flex-wrap items-center gap-2" role="navigation" aria-label="Run steps">
        {STEPS.map((label, i) => {
          const done = (run.status !== "calculated" && i < 2) || (run.status === "locked" && i === 2);
          const current = step === i;
          return (
            <React.Fragment key={label}>
              <button onClick={() => setStep(i)} aria-current={current ? "step" : undefined}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold ring-1 ring-inset transition ${
                  current ? "bg-[#087EF7] text-[#F4F7FA] ring-[#087EF7]"
                    : done ? "bg-[#39C993]/12 text-[#39C993] ring-[#39C993]/30"
                    : "bg-[#0E151D] text-[#B6C0CC] ring-[#BED2E6]/20 hover:text-[#F4F7FA]"}`}>
                {done ? <Icon name="check" size={12} /> : <span>{i + 1}</span>} {label}
              </button>
              {i < 2 && <span className="h-px w-6 bg-[#BED2E6]/25" />}
            </React.Fragment>
          );
        })}
        <span className="ml-auto text-[12px] text-[#7E8997]">J/K move between rows in Review · E expands a breakdown</span>
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-[#FF667C]/10 px-4 py-3.5 text-[13.5px] text-[#FF667C] ring-1 ring-[#FF667C]/25" role="alert">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" /> {error}
        </div>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {step === 0 && <PrepareStep run={run} editable={editable} changes={changes} toast={toast} setError={setError} onNext={() => setStep(1)} />}
          {step === 1 && <ReviewStep run={run} prev={prev} flags={flags} unexplained={unexplained}
            onBack={() => setStep(0)}
            onNext={() => { if (unexplained.length > 0) { setError(`${unexplained.length} flagged variance${unexplained.length > 1 ? "s" : ""} still need${unexplained.length > 1 ? "" : "s"} a written note before approval.`); } else { setError(null); setStep(2); } }} />}
          {step === 2 && (
            <ApproveStep run={run} isCreator={isCreator} unexplained={unexplained} funding={funding}
              onApprove={() => setConfirmApprove(true)} onLock={() => setConfirmLock(true)} toast={toast} />
          )}
        </div>

        {/* Rail — deadlines + funding + run history, always visible */}
        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="mb-3 font-display text-[13.5px] font-semibold text-[#F4F7FA]">Deadlines</h2>
            <ol className="space-y-3">
              {[
                { label: "Pay date", date: payDate, note: `Net ${eur(t.net)} to ${run.lines.length} employees` },
                { label: "Payment preparation", date: new Date(payDate.getTime() - 2 * 86400000), note: "Copy-ready instructions in step 3" },
                { label: "GPM313 + SAM filing", date: deadline, note: `GPM ${eur(t.gpm)} · Sodra ${eur(t.sodraEmployee + t.employerSodra)}` },
              ].map((d) => (
                <li key={d.label} className="flex gap-3">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#087EF7]" />
                  <div>
                    <div className="text-[13px] font-semibold text-[#F4F7FA]">{d.label} — {fmtDate(d.date.toISOString().slice(0, 10))}</div>
                    <div className="text-[12px] text-[#7E8997]">{d.note}</div>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
          <Card className="p-4">
            <h2 className="mb-2 font-display text-[13.5px] font-semibold text-[#F4F7FA]">Funding</h2>
            <div className="space-y-1.5 text-[13px]">
              <div className="flex justify-between"><span className="text-[#B6C0CC]">Net due</span><b className="tabular-nums text-[#F4F7FA]">{eur(funding.netDue)}</b></div>
              <div className="flex justify-between"><span className="text-[#B6C0CC]">Payroll account</span><span className="tabular-nums">{eur(funding.payrollAccountBalance)}</span></div>
              <div className="flex justify-between"><span className="text-[#B6C0CC]">All EUR accounts</span><span className="tabular-nums">{eur(funding.eurBalance)}</span></div>
              <div className={`flex items-center gap-1.5 pt-1 font-semibold ${funding.sufficient ? "text-[#39C993]" : "text-[#FF667C]"}`}>
                <Icon name={funding.sufficient ? "check" : "alert"} size={14} />
                {funding.sufficient ? "Covered by EUR balances" : `Shortfall ${eur(funding.shortfall)}`}
              </div>
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-[#7E8997]">Read live from the Bank module (demo data). The system never moves money — payment stays manual in Revolut.</p>
          </Card>
          {runEvents.length > 0 && (
            <Card className="p-4">
              <h2 className="mb-2 font-display text-[13.5px] font-semibold text-[#F4F7FA]">Run history</h2>
              <div className="space-y-2.5">
                {runEvents.map((a) => (
                  <div key={a.id} className="text-[12px] leading-snug">
                    <span className="font-mono text-[10.5px] font-semibold text-[#66B3FF]">{a.action}</span>
                    <p className="mt-0.5 text-[#B6C0CC]">{a.detail}</p>
                    <p className="text-[#7E8997]">{a.actor} · {new Date(a.ts).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={confirmApprove} onClose={() => setConfirmApprove(false)}
        title={`Approve ${periodLabel(run.period)} payroll — ${eur(t.net)} net to ${run.lines.length} employees?`}
        body={<>Approving binds your name to figures hash <b className="text-[#F4F7FA]">{run.figuresHash ?? "(computed at approval)"}</b> — gross {eur(t.gross)}, GPM {eur(t.gpm)}, Sodra {eur(t.sodraEmployee + t.employerSodra)}, total employer cost {eur(t.totalCost)}. After approval the figures cannot change; the run can only be locked or left for a correction run.</>}
        confirmLabel="Approve run" onConfirm={doApprove} />
      <Dialog open={confirmLock} onClose={() => setConfirmLock(false)}
        title={`Lock ${periodLabel(run.period)} payroll and issue ${run.lines.length} payslips?`}
        body={<>Locking is irreversible. Payslips become final and visible in each employee's My Space, and GPM313 + SAM filings can be generated from exactly these figures. Corrections after locking require a new adjustment run.</>}
        confirmLabel="Lock & issue payslips" onConfirm={doLock} />
    </div>
  );
}

/* ------------------------------- Step 1 ---------------------------------- */

function PrepareStep({ run, editable, changes, toast, setError, onNext }: {
  run: PayrollRun; editable: boolean;
  changes: ReturnType<typeof changeLog>;
  toast: ReturnType<typeof useToast>; setError: (e: string | null) => void; onNext: () => void;
}) {
  const store = useStore();
  const { employees } = store;
  const empById = (eid: string) => employees.find((e) => e.id === eid);
  const [drafts, setDrafts] = useState<Record<string, { hours: string; adj: string; reason: string }>>({});

  const draft = (line: PayrollRun["lines"][number]) =>
    drafts[line.employeeId] ?? {
      hours: line.hoursWorked !== null && line.hoursWorked !== undefined ? String(line.hoursWorked) : "",
      adj: String(line.adjustment ?? 0),
      reason: line.adjustmentReason ?? "",
    };

  const apply = (employeeId: string) => {
    const line = run.lines.find((l) => l.employeeId === employeeId)!;
    const d = draft(line);
    const emp = empById(employeeId);
    const hoursChanged = emp?.payType === "hourly" && d.hours !== "" && Number(d.hours) !== (line.hoursWorked ?? NaN);
    const res = store.updateRunLine(run.id, employeeId, {
      ...(hoursChanged ? { hoursWorked: Number(d.hours) } : {}),
      adjustment: Number(d.adj) || 0,
      adjustmentReason: d.reason,
    });
    if (!res.ok) { setError(res.error ?? "Edit failed."); return; }
    setError(null);
    toast.show(`Line updated for ${emp?.firstName} ${emp?.lastName} — recalculated and written to the audit log.`);
  };

  return (
    <div>
      <Card className="mb-4 p-5">
        <h2 className="mb-1 font-display text-[15px] font-semibold text-[#F4F7FA]">What changed since the previous run</h2>
        <p className="mb-3 text-[12.5px] text-[#B6C0CC]">The run was pre-calculated from contracts. This step is for changes and one-offs — never re-typing what the system already knows.</p>
        {changes.length === 0 ? (
          <p className="text-[13px] text-[#7E8997]">No changes detected against the previous run.</p>
        ) : (
          <ul className="space-y-2">
            {changes.map((c, i) => (
              <li key={i} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#B6C0CC]">
                <Icon name={c.kind === "leave" ? "sun" : c.kind === "adjustment" ? "sliders" : c.kind === "first" ? "info" : "flag"} size={14} className="mt-0.5 shrink-0 text-[#66B3FF]" />
                <span>{c.text} <span className="text-[#7E8997]">— source: {c.source}</span></span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="nice-scroll overflow-x-auto">
          <table className="w-full min-w-[860px] text-left">
            <thead className="bg-[#16212D]">
              <tr className="border-b border-[#BED2E6]/10">
                <th className={TH}>Employee</th>
                <th className={THR}>Hours</th>
                <th className={THR}>One-off ±</th>
                <th className={TH}>Reason (required for one-offs)</th>
                <th className={THR}>Gross</th>
                <th className={THR}>Net</th>
                {editable && <th className={TH} />}
              </tr>
            </thead>
            <tbody>
              {run.lines.map((line) => {
                const emp = empById(line.employeeId);
                const d = draft(line);
                const set = (patch: Partial<typeof d>) => setDrafts((s) => ({ ...s, [line.employeeId]: { ...d, ...patch } }));
                return (
                  <tr key={line.employeeId} className={ROW}>
                    <td className={TD}>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={emp ? `${emp.firstName} ${emp.lastName}` : "?"} size={30} />
                        <div>
                          <div className="text-[13px] font-semibold text-[#F4F7FA]">{emp?.firstName} {emp?.lastName}</div>
                          {emp?.status === "cross-border-unresolved" && <div className="text-[11px] font-semibold text-[#E8B34D]">Held — cross-border unresolved</div>}
                        </div>
                      </div>
                    </td>
                    <td className={TDR}>
                      {emp?.payType === "hourly" ? (
                        <input value={d.hours} disabled={!editable} onChange={(e) => set({ hours: e.target.value })}
                          className="w-20 rounded-lg bg-[#0E151D] px-2 py-1.5 text-right text-[13px] tabular-nums ring-1 ring-[#BED2E6]/15 focus:outline-none focus:ring-2 focus:ring-[#087EF7] disabled:opacity-50"
                          inputMode="decimal" aria-label={`Hours for ${emp.firstName} ${emp.lastName}`} />
                      ) : "—"}
                    </td>
                    <td className={TDR}>
                      <input value={d.adj} disabled={!editable} onChange={(e) => set({ adj: e.target.value })}
                        className="w-24 rounded-lg bg-[#0E151D] px-2 py-1.5 text-right text-[13px] tabular-nums ring-1 ring-[#BED2E6]/15 focus:outline-none focus:ring-2 focus:ring-[#087EF7] disabled:opacity-50"
                        inputMode="decimal" aria-label={`One-off adjustment for ${emp?.firstName} ${emp?.lastName}`} />
                    </td>
                    <td className={TD}>
                      <input value={d.reason} disabled={!editable} onChange={(e) => set({ reason: e.target.value })} placeholder="e.g. Q4 bonus per MD decision"
                        className="w-full min-w-[180px] rounded-lg bg-[#0E151D] px-2 py-1.5 text-[13px] ring-1 ring-[#BED2E6]/15 placeholder:text-[#7E8997] focus:outline-none focus:ring-2 focus:ring-[#087EF7] disabled:opacity-50"
                        aria-label={`Adjustment reason for ${emp?.firstName} ${emp?.lastName}`} />
                    </td>
                    <td className={TDR}>{eur(line.result.gross)}</td>
                    <td className={`${TDR} text-[#087EF7]`}>{eur(line.result.net)}</td>
                    {editable && (
                      <td className={TD}>
                        <button onClick={() => apply(line.employeeId)}
                          className="rounded-lg bg-[#0E151D] px-3 py-1.5 text-[12px] font-semibold text-[#F4F7FA] ring-1 ring-[#BED2E6]/15 transition hover:bg-[#16212D]">Apply</button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!editable && (
          <p className="border-t border-[#BED2E6]/8 bg-[#16212D]/60 px-4 py-2.5 text-[12px] text-[#7E8997]">
            This run has left Prepare — figures are frozen. Corrections go into a new run.
          </p>
        )}
      </Card>

      <div className="mt-4 flex justify-end">
        <PrimaryButton onClick={onNext}>Continue to Review <Icon name="arrow" size={15} /></PrimaryButton>
      </div>
    </div>
  );
}

/* ------------------------------- Step 2 ---------------------------------- */

function ReviewStep({ run, prev, flags, unexplained, onBack, onNext }: {
  run: PayrollRun; prev?: PayrollRun;
  flags: ReturnType<typeof computeVariances>;
  unexplained: ReturnType<typeof computeVariances>;
  onBack: () => void; onNext: () => void;
}) {
  const store = useStore();
  const { employees, setVarianceNote } = store;
  const empById = (eid: string) => employees.find((e) => e.id === eid);
  const t = runTotals(run);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [focusIdx, setFocusIdx] = useState(0);

  // J/K row navigation, E expands the breakdown (Linear pattern).
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT") return;
      if (e.key.toLowerCase() === "j") setFocusIdx((i) => Math.min(i + 1, run.lines.length - 1));
      else if (e.key.toLowerCase() === "k") setFocusIdx((i) => Math.max(i - 1, 0));
      else if (e.key.toLowerCase() === "e") {
        const line = run.lines[focusIdx];
        if (line) setExpanded((x) => (x === line.employeeId ? null : line.employeeId));
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [run.lines, focusIdx]);

  const flagFor = (eid: string) => flags.filter((f) => f.employeeId === eid);
  const delta = (now: number, before?: number) => {
    if (before === undefined) return <span className="text-[#7E8997]">new</span>;
    const d = now - before;
    if (d === 0) return <span className="text-[#7E8997]">—</span>;
    return <span className={d > 0 ? "text-[#39C993]" : "text-[#FF667C]"}>{d > 0 ? "+" : "−"}{eur(Math.abs(d))}</span>;
  };

  return (
    <div>
      {/* Summary header — the exact money story of this run */}
      <Card className="mb-4 p-5">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
          {[
            ["Gross", eur(t.gross)], ["GPM", eur(t.gpm)], ["Sodra (ee)", eur(t.sodraEmployee)],
            ["Sodra (er)", eur(t.employerSodra)], ["Net pay", eur(t.net)], ["Total cost", eur(t.totalCost)],
          ].map(([label, v]) => (
            <div key={label}>
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">{label}</div>
              <div className={`mt-1 font-display text-[17px] font-semibold tabular-nums ${label === "Net pay" ? "text-[#087EF7]" : "text-[#F4F7FA]"}`}>{v}</div>
            </div>
          ))}
        </div>
        <p className="mt-4 border-t border-[#BED2E6]/8 pt-3 text-[13px] leading-relaxed text-[#B6C0CC]">
          Leaving the company accounts: <b className="text-[#F4F7FA]">{eur(t.totalCost)}</b> in total — net pay <b className="text-[#F4F7FA]">{eur(t.net)}</b> to employees on the pay date,
          plus GPM <b className="text-[#F4F7FA]">{eur(t.gpm)}</b> and Sodra <b className="text-[#F4F7FA]">{eur(t.sodraEmployee + t.employerSodra)}</b> to VMI/Sodra by the 15th of next month.
          {prev ? <> Compared against {periodLabel(prev.period)}.</> : <> No previous locked run to compare against.</>}
        </p>
      </Card>

      {unexplained.length > 0 && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-[#E8B34D]/10 px-4 py-3.5 text-[13px] leading-relaxed text-[#E8B34D] ring-1 ring-[#E8B34D]/25" role="alert">
          <Icon name="flag" size={15} className="mt-0.5 shrink-0" />
          <span><b>{unexplained.length} flagged variance{unexplained.length > 1 ? "s" : ""} without a note.</b> The run cannot be approved until every flag carries a written explanation — the approver sees these notes.</span>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="nice-scroll overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-[#16212D]">
              <tr className="border-b border-[#BED2E6]/10">
                <th className={TH}>Employee</th>
                <th className={THR}>Gross</th>
                <th className={THR}>Δ Gross</th>
                <th className={THR}>GPM</th>
                <th className={THR}>Δ Net</th>
                <th className={THR}>Net</th>
                <th className={TH}>Flags & notes</th>
                <th className={TH} />
              </tr>
            </thead>
            <tbody>
              {run.lines.map((line, i) => {
                const emp = empById(line.employeeId);
                const prevLine = prev?.lines.find((l) => l.employeeId === line.employeeId);
                const lineFlags = flagFor(line.employeeId);
                const r = line.result;
                const isOpen = expanded === line.employeeId;
                return (
                  <React.Fragment key={line.employeeId}>
                    <tr className={`${ROW} ${focusIdx === i ? "bg-[#087EF7]/8" : ""}`} onClick={() => setFocusIdx(i)}>
                      <td className={TD}>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={emp ? `${emp.firstName} ${emp.lastName}` : "?"} size={30} />
                          <span className="text-[13px] font-semibold text-[#F4F7FA]">{emp?.firstName} {emp?.lastName}</span>
                        </div>
                      </td>
                      <td className={TDR}>{eur(r.gross)}</td>
                      <td className={TDR}>{delta(r.gross, prevLine?.result.gross)}</td>
                      <td className={TDR}>{eur(r.gpm)}</td>
                      <td className={TDR}>{delta(r.net, prevLine?.result.net)}</td>
                      <td className={`${TDR} text-[#087EF7]`}>{eur(r.net)}</td>
                      <td className={TD}>
                        {lineFlags.length === 0 ? <span className="text-[12px] text-[#7E8997]">—</span> : (
                          <div className="space-y-1.5">
                            {lineFlags.map((f, j) => (
                              <div key={j} className="flex items-start gap-1.5 text-[12px] leading-snug text-[#E8B34D]">
                                <Icon name="flag" size={12} className="mt-0.5 shrink-0" /> {f.reason}
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className={TD}>
                        <button onClick={() => setExpanded(isOpen ? null : line.employeeId)} aria-expanded={isOpen}
                          className="rounded-lg p-1.5 text-[#7E8997] transition hover:bg-[#BED2E6]/10 hover:text-[#F4F7FA]">
                          <Icon name="chevD" size={15} className={isOpen ? "rotate-180 transition" : "transition"} />
                        </button>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-[#121B25]">
                        <td colSpan={8} className="px-4 py-4">
                          <div className="grid gap-4 lg:grid-cols-2">
                            <div className="space-y-1.5 text-[13px]">
                              <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Calculation — RuleSet {r.ruleSetId} v{r.ruleSetVersion}</div>
                              <div className="flex justify-between"><span className="text-[#B6C0CC]">Gross</span><b className="tabular-nums text-[#F4F7FA]">{eur(r.gross)}</b></div>
                              <div className="flex justify-between"><span className="text-[#B6C0CC]">NPD {emp?.npdRequested ? "(written request on file)" : "(not requested)"}</span><span className="tabular-nums">{r.npd ? `− ${eur(r.npd)}` : "—"}</span></div>
                              <div className="flex justify-between"><span className="text-[#B6C0CC]">GPM on taxable {eur(r.taxableIncome)}</span><span className="tabular-nums">− {eur(r.gpm)}</span></div>
                              <div className="flex justify-between"><span className="text-[#B6C0CC]">Sodra VSD 12.52% + PSD 6.98%{emp?.pillarII ? " + pillar II 3%" : ""}</span><span className="tabular-nums">− {eur(r.sodraEmployee)}</span></div>
                              <div className="flex justify-between border-t border-dashed border-[#BED2E6]/15 pt-1.5"><span className="font-semibold text-[#B6C0CC]">Net</span><b className="tabular-nums text-[#087EF7]">{eur(r.net)}</b></div>
                              <div className="flex justify-between"><span className="text-[#7E8997]">Employer Sodra {(r.employerRate * 100).toFixed(2)}%</span><span className="tabular-nums text-[#B6C0CC]">{eur(r.employerSodra)}</span></div>
                            </div>
                            <div>
                              <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Variance notes (seen by the approver)</div>
                              {lineFlags.length === 0 ? (
                                <p className="text-[12.5px] text-[#7E8997]">No flags on this line — nothing to explain.</p>
                              ) : (
                                lineFlags.map((f, j) => (
                                  <div key={j} className="mb-2">
                                    <textarea
                                      defaultValue={run.varianceNotes?.[line.employeeId] ?? ""}
                                      onBlur={(e) => setVarianceNote(run.id, line.employeeId, e.target.value)}
                                      placeholder={`Explain: ${f.reason}`}
                                      rows={2}
                                      className="w-full rounded-lg bg-[#0E151D] px-2.5 py-2 text-[12.5px] text-[#F4F7FA] ring-1 ring-[#BED2E6]/15 placeholder:text-[#7E8997] focus:outline-none focus:ring-2 focus:ring-[#087EF7]"
                                      aria-label={`Variance note for ${emp?.firstName} ${emp?.lastName}`} />
                                  </div>
                                ))
                              )}
                              {lineFlags.length > 1 && <p className="text-[11.5px] text-[#7E8997]">One note covers all flags on this line.</p>}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-4 flex items-center justify-between">
        <GhostButton onClick={onBack}>← Back to Prepare</GhostButton>
        <PrimaryButton onClick={onNext}>Continue to Approve & fund <Icon name="arrow" size={15} /></PrimaryButton>
      </div>
    </div>
  );
}

/* ------------------------------- Step 3 ---------------------------------- */

function ApproveStep({ run, isCreator, unexplained, funding, onApprove, onLock, toast }: {
  run: PayrollRun; isCreator: boolean;
  unexplained: ReturnType<typeof computeVariances>;
  funding: ReturnType<typeof fundingState>;
  onApprove: () => void; onLock: () => void; toast: ReturnType<typeof useToast>;
}) {
  const store = useStore();
  const { employees, bank, runs } = store;
  const empById = (eid: string) => employees.find((e) => e.id === eid);
  const t = runTotals(run);

  // Reconcile against ALL locked runs' expected payments — the same single
  // reconciliation the Bank page shows. Matching this run's lines in
  // isolation would let an earlier month's payment (same employee, same
  // amount) falsely "match" this run by counterparty + amount.
  const expected: ExpectedPayment[] = run.status === "locked" ? expectedPayments(runs, employees) : [];
  const recon = reconcilePayroll(expected, bank.transactions);
  const reconFor = (ref: string) => recon.find((l) => l.expected?.reference === ref);

  const checks: { ok: boolean; label: string; detail: string }[] = [
    {
      ok: !isCreator,
      label: "Four-eyes",
      detail: isCreator
        ? `You created this run (${run.createdByName}) — a different person must approve it. Sign in as Finance or the MD.`
        : `Approver (${store.user?.name}) differs from creator (${run.createdByName}).`,
    },
    {
      ok: unexplained.length === 0,
      label: "Variance notes",
      detail: unexplained.length === 0 ? "Every flagged variance carries a written explanation." : `${unexplained.length} flagged variance(s) still unexplained — go back to Review.`,
    },
    { ok: true, label: "RuleSet", detail: `${run.ruleSetId} is active for this period; an expired rule set would have stopped the calculation.` },
    {
      ok: funding.sufficient,
      label: "Funding",
      detail: funding.sufficient
        ? `EUR balances ${eur(funding.eurBalance)} cover the net ${eur(funding.netDue)} (Payroll account holds ${eur(funding.payrollAccountBalance)}).`
        : `EUR balances ${eur(funding.eurBalance)} do not cover the net ${eur(funding.netDue)} — shortfall ${eur(funding.shortfall)}. Top up before the pay date; approval is still possible, locking is not advised.`,
    },
  ];

  const allInstructions = run.lines.map((l) => {
    const e = empById(l.employeeId);
    return `${e?.firstName} ${e?.lastName} · ${e?.iban} · ${l.result.net.toFixed(2)} EUR · ${l.paymentReference}`;
  }).join("\n");

  return (
    <div>
      <Card className="mb-4 p-5">
        <h2 className="mb-3 font-display text-[15px] font-semibold text-[#F4F7FA]">Validation — re-run at this gate</h2>
        <div className="space-y-2.5">
          {checks.map((c) => (
            <div key={c.label} className="flex items-start gap-2.5 text-[13px] leading-relaxed">
              <Icon name={c.ok ? "check" : "alert"} size={15} className={`mt-0.5 shrink-0 ${c.ok ? "text-[#39C993]" : "text-[#E8B34D]"}`} />
              <span className="text-[#B6C0CC]"><b className="text-[#F4F7FA]">{c.label}.</b> {c.detail}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#BED2E6]/8 pt-4">
          {run.status === "calculated" && (
            <>
              <PrimaryButton onClick={onApprove} disabled={isCreator || unexplained.length > 0}>
                <Icon name="check" size={15} /> Approve run
              </PrimaryButton>
              <span className="text-[12.5px] text-[#7E8997]">
                {isCreator ? "Disabled for the creator — four-eyes." : unexplained.length > 0 ? "Disabled until every variance is explained." : `Approving binds your name to net ${eur(t.net)} for ${run.lines.length} employees.`}
              </span>
            </>
          )}
          {run.status === "approved" && (
            <>
              <PrimaryButton onClick={onLock}>
                <Icon name="lock" size={14} /> Lock run & issue payslips
              </PrimaryButton>
              <span className="text-[12.5px] text-[#7E8997]">Approved by {run.approvedByName} · figures hash {run.figuresHash}. Locking is irreversible.</span>
            </>
          )}
          {run.status === "locked" && (
            <span className="flex items-center gap-2 text-[13px] text-[#B6C0CC]">
              <Icon name="lock" size={14} className="text-[#39C993]" /> Locked {run.lockedAt ? new Date(run.lockedAt).toLocaleString("en-GB") : ""} — payslips issued.
              <Link href="/payslips" className="font-semibold text-[#66B3FF] hover:underline">View payslips</Link>
              <Link href="/filings" className="font-semibold text-[#66B3FF] hover:underline">Filings</Link>
            </span>
          )}
        </div>
      </Card>

      {/* Payment instructions — references reconcile into the bank ledger */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#BED2E6]/8 px-5 py-3.5">
          <h2 className="font-display text-[14.5px] font-semibold text-[#F4F7FA]">Payment instructions — Revolut (manual)</h2>
          <span className="text-[12px] text-[#7E8997]">Pay each line in Revolut with exactly this reference — the Bank page matches on it.</span>
          <span className="ml-auto"><CopyButton value={allInstructions} label="Copy all" toastMessage="All payment instructions copied." /></span>
        </div>
        <div className="nice-scroll overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead className="bg-[#16212D]">
              <tr className="border-b border-[#BED2E6]/10">
                <th className={TH}>Employee</th>
                <th className={TH}>IBAN</th>
                <th className={THR}>Amount</th>
                <th className={TH}>Reference</th>
                <th className={TH}>Bank match</th>
                <th className={TH} />
              </tr>
            </thead>
            <tbody>
              {run.lines.map((l) => {
                const e = empById(l.employeeId);
                const line = run.status === "locked" ? reconFor(l.paymentReference) : undefined;
                return (
                  <tr key={l.employeeId} className={ROW}>
                    <td className={TD}><span className="font-semibold text-[#F4F7FA]">{e?.firstName} {e?.lastName}</span></td>
                    <td className={`${TD} font-mono text-[12px]`}>{e?.iban}</td>
                    <td className={TDR}>{eur(l.result.net)}</td>
                    <td className={`${TD} font-mono text-[12px]`}>{l.paymentReference}</td>
                    <td className={TD}>
                      {run.status !== "locked" ? <span className="text-[12px] text-[#7E8997]">Releases at lock</span>
                        : line?.status === "matched" ? <Pill tone="green"><Icon name="check" size={11} />Matched in bank</Pill>
                        : line?.status === "amount_mismatch" ? <Pill tone="red"><Icon name="alert" size={11} />Bank paid {eur(line.actualAmount ?? 0)}</Pill>
                        : line?.status === "failed_payment" ? <Pill tone="red"><Icon name="alert" size={11} />Payment failed</Pill>
                        : <Pill tone="amber"><Icon name="clock" size={11} />Awaiting bank payment</Pill>}
                    </td>
                    <td className={TD}>
                      <CopyButton value={`${e?.firstName} ${e?.lastName} · ${e?.iban} · ${l.result.net.toFixed(2)} EUR · ${l.paymentReference}`} label="Copy" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="mt-3 text-[12px] leading-relaxed text-[#7E8997]">
        The system never moves money. After paying in Revolut, the Bank page's reconciliation panel matches each payment by reference and amount — a payment with no match (or a bank debit with no expected payment) stays visible as an exception until it is explained.
      </p>
    </div>
  );
}
