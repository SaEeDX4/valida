"use client";
import { Card, PageHeader, Pill, Icon, Restricted } from "@/components/ui";
import { eur } from "@/lib/format";
import { useStore } from "@/lib/store";

const STEPS = [
  { n: 1, title: "Admin enables the API once", text: "In Revolut Business: Settings → API. The dashboard receives a strictly READ scope — it can never create payments or move money." },
  { n: 2, title: "Transactions stream in", text: "Webhooks (TransactionCreated / TransactionStateChanged) notify the dashboard in near-real time; a scheduled sync reconciles anything missed." },
  { n: 3, title: "Automatic matching", text: "Each salary payment is matched three ways — payslip ↔ payroll record ↔ bank transaction — on exact amount, employee IBAN and the unique payment reference." },
  { n: 4, title: "Exceptions, never silence", text: "A missing, reversed or mismatched payment lands in an exception queue for the MD. Nothing passes unnoticed." },
];

const MOCK = [
  { ref: "PAY-2026-12-EMP002", who: "Laura Petrauskaitė", amount: 1610.0, state: "Matched — amount + IBAN + reference", tone: "green" as const },
  { ref: "PAY-2026-12-EMP003", who: "Tomas Kazlauskas", amount: 1022.89, state: "Matched — amount + IBAN + reference", tone: "green" as const },
  { ref: "PAY-2026-12-EMP004", who: "Greta Jankauskaitė", amount: 846.96, state: "Awaiting transaction", tone: "amber" as const },
];

export default function BankPage() {
  const { user } = useStore();
  if (user?.role === "Employee") return <Restricted what="The bank module" />;
  return (
    <div>
      <PageHeader title="Bank — Revolut Business"
        sub="Read-only bank connection and automatic reconciliation of salary payments. This is a Phase 2 module — the design below is final, the live connection is not yet enabled." />

      <Card className="relative overflow-hidden p-6">
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#66B3FF]/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#16212D] text-[#F4F7FA] shadow-lg">
            <Icon name="bank" size={26} />
          </div>
          <div className="min-w-[240px] flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold text-[#F4F7FA]">Revolut Business — company account</h2>
              <Pill tone="amber"><span className="h-1.5 w-1.5 rounded-full bg-[#E8B34D]/100" />Not connected — Phase 2</Pill>
            </div>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#B6C0CC]">
              No live bank data is shown anywhere in this build, and nothing here is simulated as real. Until the connection is enabled,
              salaries are paid manually in Revolut and recorded in each payroll run with date, amount and reference.
            </p>
          </div>
          <div className="rounded-2xl bg-[#16212D] px-4 py-3 ring-1 ring-[#BED2E6]/8">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">Requirements</div>
            <div className="mt-1 text-[13px] font-medium leading-relaxed text-[#B6C0CC]">
              Revolut plan with API access (Grow or above)<br />Admin enables API · authorisation renewed periodically
            </div>
          </div>
        </div>
      </Card>

      <h2 className="mb-3 mt-7 text-[15px] font-semibold text-[#F4F7FA]">How the connection will work</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((s) => (
          <Card key={s.n} className="p-5">
            <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#087EF7] to-[#66B3FF] text-sm font-semibold text-[#F4F7FA] shadow">{s.n}</div>
            <h3 className="text-sm font-semibold text-[#F4F7FA]">{s.title}</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#B6C0CC]">{s.text}</p>
          </Card>
        ))}
      </div>

      <div className="mb-3 mt-7 flex items-center gap-3">
        <h2 className="text-[15px] font-semibold text-[#F4F7FA]">Reconciliation preview</h2>
        <Pill tone="slate">Illustration — not live bank data</Pill>
      </div>
      <Card className="overflow-hidden opacity-90">
        <div className="nice-scroll overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#BED2E6]/8 bg-[#16212D] text-[11px] uppercase tracking-[0.12em] text-[#7E8997]">
                <th className="px-5 py-3.5 font-semibold">Payment reference</th>
                <th className="px-4 py-3.5 font-semibold">Employee</th>
                <th className="px-4 py-3.5 text-right font-semibold">Net amount</th>
                <th className="px-5 py-3.5 font-semibold">Reconciliation state</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#BED2E6]/10">
              {MOCK.map((row) => (
                <tr key={row.ref}>
                  <td className="px-5 py-3.5 font-mono text-[12.5px] text-[#B6C0CC]">{row.ref}</td>
                  <td className="px-4 py-3.5 font-medium text-[#F4F7FA]">{row.who}</td>
                  <td className="px-4 py-3.5 text-right font-semibold text-[#F4F7FA]">{eur(row.amount)}</td>
                  <td className="px-5 py-3.5">
                    {row.tone === "green"
                      ? <Pill tone="green"><Icon name="check" size={12} />{row.state}</Pill>
                      : <Pill tone="amber"><Icon name="clock" size={12} />{row.state}</Pill>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-start gap-2 border-t border-[#BED2E6]/8 bg-[#16212D]/60 px-5 py-3 text-[12px] leading-relaxed text-[#7E8997]">
          <Icon name="shield" size={13} className="mt-0.5 shrink-0" />
          Security design: API credentials live only in an encrypted vault (EEA), the scope is verified on every sync — if anything beyond READ appears, the connection cuts itself automatically. A leaked read-only key cannot move money, but it is still treated as a GDPR incident (72-hour notification to the VDAI).
        </div>
      </Card>
    </div>
  );
}
