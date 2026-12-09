"use client";
import { useState } from "react";
import Link from "next/link";
import { useStore, runTotals, type Filing } from "@/lib/store";
import {
  buildGpm313Data,
  buildSamData,
  gpm313ToXml,
  samToXml,
  paymentInstructions,
  filingDeadlineForPeriod,
  FILING_FORMAT_NOTE,
} from "@/lib/filings";
import { eur, periodLabel, fmtDate, daysUntil } from "@/lib/format";
import { Card, PageHeader, Pill, StatusPill, PrimaryButton, GhostButton, Icon, Restricted } from "@/components/ui";
import { useToast, downloadTextFile } from "@/components/Toast";

function downloadXml(name: string, xml: string) {
  downloadTextFile(name, xml, "application/xml;charset=utf-8");
}

function CopyBlock({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable in this context — the text stays selectable */
    }
  };
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">{label}</span>
        <button onClick={copy} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-semibold text-[#66B3FF] transition hover:bg-[#087EF7]/10">
          <Icon name={copied ? "check" : "copy"} size={13} /> {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="nice-scroll overflow-x-auto whitespace-pre-wrap rounded-xl bg-[#05070A] px-3.5 py-3 font-mono text-[12px] leading-relaxed text-[#B6C0CC] ring-1 ring-[#BED2E6]/10">{text}</pre>
    </div>
  );
}

export default function FilingsPage() {
  const { user, runs, employees, filings, generateFilings, setFilingStatus } = useStore();
  const toast = useToast();

  if (user?.role === "Employee") return <Restricted what="Statutory filings" />;

  const sortedRuns = [...runs].sort((a, b) => b.period.localeCompare(a.period));

  const doGenerate = (runId: string) => {
    const res = generateFilings(runId);
    if (!res.ok) toast.show(res.error ?? "Generation failed.");
    else toast.show("Filings generated from the locked run figures. They are files only — submission happens in EDS/EDAS with the MD's e-signature.", { long: true });
  };

  const doStatus = (f: Filing, next: "uploaded" | "accepted", receiptNo?: string) => {
    const res = setFilingStatus(f.id, next, receiptNo);
    if (!res.ok) toast.show(res.error ?? "Status change failed.");
    else toast.show(`${f.kind} for ${periodLabel(f.period)} → ${next}. Recorded in the audit log.`);
  };

  // KPI strip — deadlines and what is still owed, from the same records.
  const openDeadlines = sortedRuns
    .filter((r) => r.status === "locked")
    .map((r) => ({ period: r.period, deadline: filingDeadlineForPeriod(r.period), accepted: filings.filter((f) => f.runId === r.id && f.status === "accepted").length }))
    .filter((x) => x.accepted < 2)
    .sort((a, b) => a.deadline.getTime() - b.deadline.getTime());
  const nextDeadline = openDeadlines[0];
  const outstanding = filings.filter((f) => f.status !== "accepted")
    .reduce((a, f) => a + (f.kind === "GPM313" ? (f.gpmTotal ?? 0) : f.payableTotal), 0);
  const acceptedCount = filings.filter((f) => f.status === "accepted").length;

  return (
    <div>
      <PageHeader
        title="Statutory filings — GPM313 & SAM"
        sub="Declarations are generated from the locked payslip figures of each run — never from a second set of numbers. GPM313 goes to VMI (EDS), SAM to Sodra (EDAS), both by the 15th of the following month."
      />

      <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-[#087EF7]/8 px-4 py-3.5 text-[12.5px] leading-relaxed text-[#B6C0CC] ring-1 ring-[#087EF7]/20">
        <Icon name="shield" size={15} className="mt-0.5 shrink-0 text-[#66B3FF]" />
        <span>
          <b className="text-[#F4F7FA]">Honesty boundary:</b> “Generated” means the file exists — it never means “submitted”.
          Submission is the Managing Director's act in EDS/EDAS with a qualified e-signature; only the official
          acceptance receipt recorded here proves the obligation was met. XML format: {FILING_FORMAT_NOTE}
        </span>
      </div>

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Card className="relative overflow-hidden p-5">
          <div className="absolute inset-x-0 top-0 h-[3px] opacity-90" style={{ background: "linear-gradient(90deg, #087EF7, #66B3FF)" }} />
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Next open deadline</div>
          {nextDeadline ? (
            <>
              <div className="mt-2 font-display text-[20px] font-semibold leading-none text-[#F4F7FA]">{fmtDate(nextDeadline.deadline.toISOString().slice(0, 10))}</div>
              <div className="mt-2 text-[12px] text-[#B6C0CC]">{periodLabel(nextDeadline.period)} filings · {daysUntil(nextDeadline.deadline)} days left</div>
            </>
          ) : (
            <>
              <div className="mt-2 font-display text-[20px] font-semibold leading-none text-[#39C993]">All accepted</div>
              <div className="mt-2 text-[12px] text-[#B6C0CC]">Every generated filing has an acceptance receipt recorded.</div>
            </>
          )}
        </Card>
        <Card className="relative overflow-hidden p-5">
          <div className="absolute inset-x-0 top-0 h-[3px] opacity-90" style={{ background: "linear-gradient(90deg, #087EF7, #66B3FF)" }} />
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Filings accepted</div>
          <div className="mt-2 font-display text-[20px] font-semibold leading-none text-[#F4F7FA]">{acceptedCount} of {filings.length}</div>
          <div className="mt-2 text-[12px] text-[#B6C0CC]">Acceptance is proven only by the EDS/EDAS receipt number recorded on the filing.</div>
        </Card>
        <Card className="relative overflow-hidden p-5">
          <div className="absolute inset-x-0 top-0 h-[3px] opacity-90" style={{ background: "linear-gradient(90deg, #087EF7, #66B3FF)" }} />
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Payable on open filings</div>
          <div className="mt-2 font-display text-[20px] font-semibold leading-none tabular-nums text-[#F4F7FA]">{eur(outstanding)}</div>
          <div className="mt-2 text-[12px] text-[#B6C0CC]">GPM + Sodra totals of filings not yet accepted — paid manually in Revolut.</div>
        </Card>
      </div>

      {sortedRuns.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#087EF7]/8 text-[#087EF7]">
            <Icon name="send" size={26} />
          </div>
          <h2 className="text-lg font-semibold text-[#F4F7FA]">No payroll runs yet</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[#B6C0CC]">
            Filings are generated per payroll run, once the run is locked. Create a run, have it approved by a second person, and lock it.
          </p>
          <Link href="/payroll" className="mt-4 inline-block text-sm font-semibold text-[#66B3FF] hover:underline">Go to payroll runs →</Link>
        </Card>
      ) : (
        <div className="space-y-4">
          {sortedRuns.map((run) => {
            const t = runTotals(run);
            const runFilings = filings.filter((f) => f.runId === run.id);
            const deadline = filingDeadlineForPeriod(run.period);
            const dDays = daysUntil(deadline);
            const instructions = run.status === "locked" ? paymentInstructions(run, employees) : [];
            return (
              <Card key={run.id} className="p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-[180px] flex-1">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[16px] font-semibold text-[#F4F7FA]">{periodLabel(run.period)}</span>
                      <StatusPill status={run.status} />
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-[#7E8997]">
                      {run.id} · GPM {eur(t.gpm)} · Sodra payable {eur(t.sodraEmployee + t.employerSodra)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Filing deadline</div>
                    <div className="mt-0.5 font-semibold text-[#F4F7FA]">{fmtDate(deadline.toISOString().slice(0, 10))}</div>
                    <div className={`text-[12px] font-semibold ${dDays < 0 ? "text-[#FF667C]" : dDays <= 7 ? "text-[#E8B34D]" : "text-[#7E8997]"}`}>
                      {dDays < 0 ? `${-dDays} days overdue` : dDays === 0 ? "Due today" : `${dDays} days left`}
                    </div>
                  </div>
                </div>

                {run.status !== "locked" ? (
                  <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#16212D] px-3.5 py-3 text-[12.5px] leading-relaxed text-[#B6C0CC] ring-1 ring-[#BED2E6]/8">
                    <Icon name="lock" size={14} className="mt-0.5 shrink-0 text-[#E8B34D]" />
                    <span>Filings unlock when this run is <b className="text-[#F4F7FA]">locked</b> — declarations must be built from final figures, so a calculated or merely approved run cannot generate them. <Link href={`/payroll/${run.id}`} className="font-semibold text-[#66B3FF] hover:underline">Open the run →</Link></span>
                  </div>
                ) : runFilings.length === 0 ? (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <PrimaryButton onClick={() => doGenerate(run.id)}>
                      <Icon name="file" size={16} /> Generate GPM313 + SAM from this locked run
                    </PrimaryButton>
                    <span className="text-[12.5px] text-[#7E8997]">One click generates both declarations from the locked figures and writes them to the audit log.</span>
                  </div>
                ) : (
                  <>
                    <div className="mt-4 grid gap-4 lg:grid-cols-2">
                      {runFilings.map((f) => {
                        const isGpm = f.kind === "GPM313";
                        return (
                          <div key={f.id} className="rounded-2xl bg-[#121B25] p-4 ring-1 ring-[#BED2E6]/10">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="text-[15px] font-semibold text-[#F4F7FA]">{f.kind}</div>
                                <div className="text-[11.5px] text-[#7E8997]">{isGpm ? "VMI · EDS — monthly income tax declaration" : "Sodra · EDAS — insured income & contributions"}</div>
                              </div>
                              <StatusPill status={f.status} />
                            </div>

                            <div className="mt-3 space-y-1.5 text-[13px]">
                              {isGpm ? (
                                <div className="flex justify-between"><span className="text-[#B6C0CC]">GPM payable</span><b className="text-[#F4F7FA]">{eur(f.gpmTotal ?? 0)}</b></div>
                              ) : (
                                <>
                                  <div className="flex justify-between"><span className="text-[#B6C0CC]">Insured income</span><span className="text-[#F4F7FA]">{eur(f.insuredTotal ?? 0)}</span></div>
                                  <div className="flex justify-between"><span className="text-[#B6C0CC]">Employee contributions</span><span className="text-[#F4F7FA]">{eur(f.employeeContribTotal ?? 0)}</span></div>
                                  <div className="flex justify-between"><span className="text-[#B6C0CC]">Employer contributions</span><span className="text-[#F4F7FA]">{eur(f.employerContribTotal ?? 0)}</span></div>
                                  <div className="flex justify-between border-t border-dashed border-[#BED2E6]/15 pt-1.5"><span className="font-semibold text-[#B6C0CC]">Sodra payable</span><b className="text-[#F4F7FA]">{eur(f.payableTotal)}</b></div>
                                </>
                              )}
                              <div className="flex justify-between text-[12px]"><span className="text-[#7E8997]">Generated</span><span className="text-[#B6C0CC]">{new Date(f.generatedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {f.generatedBy}</span></div>
                              {f.uploadedAt && <div className="flex justify-between text-[12px]"><span className="text-[#7E8997]">Uploaded</span><span className="text-[#B6C0CC]">{new Date(f.uploadedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></div>}
                              {f.status === "accepted" && (
                                <div className="flex justify-between text-[12px]"><span className="text-[#7E8997]">Acceptance receipt</span><span className="font-mono font-semibold text-[#39C993]">{f.receiptNo}</span></div>
                              )}
                            </div>

                            <div className="mt-3.5 flex flex-wrap items-center gap-2">
                              <GhostButton onClick={() => {
                                const xml = isGpm ? gpm313ToXml(buildGpm313Data(run, employees)) : samToXml(buildSamData(run, employees));
                                downloadXml(`${f.kind}-${run.period}.xml`, xml);
                              }}>
                                <Icon name="download" size={15} /> Download XML
                              </GhostButton>
                              {f.status === "generated" && (
                                <PrimaryButton onClick={() => doStatus(f, "uploaded")}>
                                  <Icon name="send" size={15} /> Mark as uploaded
                                </PrimaryButton>
                              )}
                            </div>
                            {f.status === "uploaded" && (
                              <form
                                className="mt-3 flex flex-wrap items-center gap-2"
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const fd = new FormData(e.currentTarget);
                                  doStatus(f, "accepted", String(fd.get("receiptNo") ?? ""));
                                }}
                              >
                                <input name="receiptNo" required placeholder="Acceptance receipt No. (from EDS/EDAS)"
                                  className="min-w-[220px] flex-1 rounded-xl bg-[#05070A] px-3.5 py-2.5 font-mono text-[13px] text-[#F4F7FA] ring-1 ring-[#BED2E6]/20 placeholder:text-[#7E8997] focus:outline-none focus:ring-2 focus:ring-[#087EF7]" />
                                <PrimaryButton>
                                  <Icon name="check" size={15} /> Record acceptance
                                </PrimaryButton>
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Payment instructions */}
                    <div className="mt-4 rounded-2xl bg-[#16212D] p-4 ring-1 ring-[#BED2E6]/8">
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <Icon name="bank" size={16} className="shrink-0 text-[#66B3FF]" />
                        <h3 className="text-[13.5px] font-semibold text-[#F4F7FA]">Payment instructions — copy into Revolut</h3>
                        <Pill tone="slate">Payment itself stays manual</Pill>
                      </div>
                      <div className="grid gap-4 lg:grid-cols-2">
                        {instructions.map((ins) => (
                          <CopyBlock
                            key={ins.kind}
                            label={ins.kind === "GPM313" ? "Pay GPM to VMI" : "Pay Sodra contributions"}
                            text={[
                              `Payee: ${ins.payee}`,
                              ...(ins.paymentCode ? [`Payment code: ${ins.paymentCode}`] : []),
                              `Amount: ${ins.amount.toFixed(2)} EUR`,
                              `Purpose: ${ins.purpose}`,
                            ].join("\n")}
                          />
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
