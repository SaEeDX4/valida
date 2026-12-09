"use client";
import { useMemo, useState } from "react";
import { useStore, type AuditEntry } from "@/lib/store";
import { fmtDateTime } from "@/lib/format";
import { Card, PageHeader, Icon, GhostButton, Dialog, Drawer, EmptyState, TH, TD, ROW, Restricted, INPUT } from "@/components/ui";
import { useToast } from "@/components/Toast";

const ACTION_TONE: Record<string, string> = {
  PAYSLIP_VIEWED: "bg-[#66B3FF]/10 text-[#66B3FF]",
  PAYROLL_RUN_APPROVED: "bg-[#39C993]/10 text-[#39C993]",
  PAYROLL_RUN_LOCKED: "bg-[#BED2E6]/8 text-[#F4F7FA]",
  PAYROLL_RUN_CREATED: "bg-[#087EF7]/8 text-[#66B3FF]",
  LOGIN: "bg-[#BED2E6]/10 text-[#B6C0CC]",
};

export default function AuditPage() {
  const { audit, resetDemo, user } = useStore();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [actor, setActor] = useState("");
  const [selected, setSelected] = useState<AuditEntry | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const entries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...audit].reverse().filter((a) =>
      (!action || a.action === action) &&
      (!actor || a.actor === actor) &&
      (!q || `${a.detail} ${a.actor} ${a.action}`.toLowerCase().includes(q)));
  }, [audit, search, action, actor]);

  const actions = useMemo(() => [...new Set(audit.map((a) => a.action))].sort(), [audit]);
  const actors = useMemo(() => [...new Set(audit.map((a) => a.actor))].sort(), [audit]);

  // The log contains other employees' events and figures — admin roles only.
  if (user?.role === "Employee") return <Restricted what="The audit log" />;

  return (
    <div>
      <PageHeader title="Audit Log"
        sub="Append-only record of everything that happens in the system — including every payslip view. Entries cannot be edited or deleted; in production the log is hash-chained and stored separately from the application database."
        action={<GhostButton onClick={() => setConfirmReset(true)}>Reset demo data</GhostButton>} />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-[300px]">
          <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7E8997]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search detail, actor, action…"
            className={`${INPUT} pl-9`} aria-label="Search audit log" />
        </div>
        <select value={action} onChange={(e) => setAction(e.target.value)} className="rounded-full bg-[#0E151D] px-3 py-2 text-[12px] font-semibold text-[#B6C0CC] ring-1 ring-[#BED2E6]/15" aria-label="Action filter">
          <option value="">All actions</option>
          {actions.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <select value={actor} onChange={(e) => setActor(e.target.value)} className="rounded-full bg-[#0E151D] px-3 py-2 text-[12px] font-semibold text-[#B6C0CC] ring-1 ring-[#BED2E6]/15" aria-label="Actor filter">
          <option value="">All actors</option>
          {actors.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <span className="text-[12px] text-[#7E8997]">{entries.length} of {audit.length} entries</span>
      </div>

      <Card className="overflow-hidden">
        <div className="nice-scroll overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="sticky top-0 z-10 bg-[#16212D]">
              <tr className="border-b border-[#BED2E6]/10">
                <th className={TH}>When</th>
                <th className={TH}>Actor</th>
                <th className={TH}>Action</th>
                <th className={TH}>Detail</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((a) => (
                <tr key={a.id} onClick={() => setSelected(a)} className={`${ROW} cursor-pointer`}>
                  <td className={`${TD} whitespace-nowrap`}>{fmtDateTime(a.ts)}</td>
                  <td className={`${TD} whitespace-nowrap font-medium text-[#F4F7FA]`}>{a.actor}</td>
                  <td className={TD}>
                    <span className={`rounded-lg px-2 py-1 font-mono text-[10.5px] font-semibold ${ACTION_TONE[a.action] ?? "bg-[#087EF7]/8 text-[#66B3FF]"}`}>{a.action}</span>
                  </td>
                  <td className={`${TD} max-w-[520px] truncate`}>{a.detail}</td>
                </tr>
              ))}
              {entries.length === 0 && (
                <tr><td colSpan={4}>
                  <EmptyState icon="scroll" title="No entries match these filters"
                    body="The audit log itself is never filtered away — only this view is. Clear the filters to see every recorded event."
                    action={<button onClick={() => { setSearch(""); setAction(""); setActor(""); }} className="rounded-lg bg-[#087EF7] px-3.5 py-2 text-[12.5px] font-semibold text-[#F4F7FA]">Clear filters</button>} />
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-start gap-2 border-t border-[#BED2E6]/8 bg-[#16212D]/60 px-5 py-3 text-[12px] leading-relaxed text-[#7E8997]">
          <Icon name="lock" size={13} className="mt-[2px] shrink-0" />
          {audit.length} entries · Retention in production: payroll records 50 years (contracts & one payslip copy) / 10 years (accounting) under Lithuanian archive rules.
        </div>
      </Card>

      <Drawer open={!!selected} onClose={() => setSelected(null)} title="Audit entry" sub={selected ? `${selected.id} · ${fmtDateTime(selected.ts)}` : ""}>
        {selected && (
          <div className="space-y-3 text-[13px]">
            <div className="flex justify-between gap-3"><span className="text-[#7E8997]">Actor</span><span className="font-medium text-[#F4F7FA]">{selected.actor}</span></div>
            <div className="flex justify-between gap-3"><span className="text-[#7E8997]">Action</span><span className={`rounded-lg px-2 py-1 font-mono text-[10.5px] font-semibold ${ACTION_TONE[selected.action] ?? "bg-[#087EF7]/8 text-[#66B3FF]"}`}>{selected.action}</span></div>
            <div>
              <div className="mb-1 text-[#7E8997]">Detail</div>
              <p className="rounded-xl bg-[#16212D] px-3.5 py-3 leading-relaxed text-[#B6C0CC] ring-1 ring-[#BED2E6]/8">{selected.detail}</p>
            </div>
            <p className="text-[12px] leading-relaxed text-[#7E8997]">
              Entries are append-only: they cannot be edited or deleted from this console. In production each entry is hash-chained
              to the previous one and stored separately from the application database, so tampering is detectable.
            </p>
          </div>
        )}
      </Drawer>

      <Dialog open={confirmReset} onClose={() => setConfirmReset(false)}
        title="Reset all demo data?"
        body="Every local change — runs, filings, leave decisions, bank categories, saved views — returns to the original seed. This cannot be undone."
        confirmLabel="Reset everything" danger
        onConfirm={() => { resetDemo(); setConfirmReset(false); toast.show("Demo data reset to the original seed."); }} />
    </div>
  );
}
