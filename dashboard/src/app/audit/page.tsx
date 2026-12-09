"use client";
import { useStore } from "@/lib/store";
import { Card, PageHeader, Icon, GhostButton, Restricted } from "@/components/ui";

const ACTION_TONE: Record<string, string> = {
  PAYSLIP_VIEWED: "bg-[#66B3FF]/10 text-[#66B3FF]",
  PAYROLL_RUN_APPROVED: "bg-[#39C993]/10 text-[#39C993]",
  PAYROLL_RUN_LOCKED: "bg-[#BED2E6]/8 text-[#F4F7FA]",
  PAYROLL_RUN_CREATED: "bg-[#087EF7]/8 text-[#66B3FF]",
  LOGIN: "bg-[#BED2E6]/10 text-[#B6C0CC]",
};

export default function AuditPage() {
  const { audit, resetDemo, user } = useStore();
  // The log contains other employees' events and figures — admin roles only.
  if (user?.role === "Employee") return <Restricted what="The audit log" />;
  const entries = [...audit].reverse();
  return (
    <div>
      <PageHeader title="Audit Log"
        sub="Append-only record of everything that happens in the system — including every payslip view. Entries cannot be edited or deleted; in production the log is hash-chained and stored separately from the application database."
        action={<GhostButton onClick={() => { if (confirm("Reset all local demo data to the original seed?")) resetDemo(); }}>Reset demo data</GhostButton>} />

      <Card className="overflow-hidden">
        <div className="nice-scroll overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#BED2E6]/8 bg-[#16212D] text-[11px] uppercase tracking-[0.12em] text-[#7E8997]">
                <th className="px-5 py-3.5 font-semibold">When</th>
                <th className="px-4 py-3.5 font-semibold">Actor</th>
                <th className="px-4 py-3.5 font-semibold">Action</th>
                <th className="px-5 py-3.5 font-semibold">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#BED2E6]/10">
              {entries.map((a) => (
                <tr key={a.id} className="transition hover:bg-[#16212D]/60">
                  <td className="whitespace-nowrap px-5 py-3 text-[12.5px] text-[#B6C0CC]">
                    {new Date(a.ts).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-[#F4F7FA]">{a.actor}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-lg px-2 py-1 font-mono text-[10.5px] font-semibold ${ACTION_TONE[a.action] ?? "bg-[#087EF7]/8 text-[#66B3FF]"}`}>{a.action}</span>
                  </td>
                  <td className="px-5 py-3 text-[#B6C0CC]">{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-start gap-2 border-t border-[#BED2E6]/8 bg-[#16212D]/60 px-5 py-3 text-[12px] leading-relaxed text-[#7E8997]">
          <Icon name="lock" size={13} className="mt-[2px] shrink-0" />
          {audit.length} entries · Retention in production: payroll records 50 years (contracts & one payslip copy) / 10 years (accounting) under Lithuanian archive rules.
        </div>
      </Card>
    </div>
  );
}
