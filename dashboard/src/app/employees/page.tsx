"use client";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { eur, maskIban, fmtDate } from "@/lib/format";
import { Card, PageHeader, StatusPill, Avatar, Icon, Restricted } from "@/components/ui";

export default function EmployeesPage() {
  const { employees, user } = useStore();
  // Self-service accounts see only their own record (via My space / their profile).
  if (user?.role === "Employee") return <Restricted what="The employee directory" />;
  return (
    <div>
      <PageHeader title="Employees" sub="Everyone on Valida's payroll. Bank details are masked by default; every record change is written to the audit log." />
      <Card className="overflow-hidden">
        <div className="nice-scroll overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#BED2E6]/8 bg-[#16212D] text-[11px] uppercase tracking-[0.12em] text-[#7E8997]">
                <th className="px-5 py-3.5 font-semibold">Employee</th>
                <th className="px-4 py-3.5 font-semibold">Contract</th>
                <th className="px-4 py-3.5 font-semibold">Pay basis</th>
                <th className="px-4 py-3.5 font-semibold">IBAN</th>
                <th className="px-4 py-3.5 font-semibold">Started</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#BED2E6]/10">
              {employees.map((e, i) => (
                <tr key={e.id} className="group transition hover:bg-[#16212D]/70">
                  <td className="px-5 py-3.5">
                    <Link href={`/employees/${e.id}`} className="flex items-center gap-3">
                      <Avatar name={`${e.firstName} ${e.lastName}`} idx={i} size={38} />
                      <span>
                        <span className="block font-semibold text-[#F4F7FA] group-hover:underline">{e.firstName} {e.lastName}</span>
                        <span className="block text-[12px] text-[#7E8997]">{e.title} · {e.department}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 text-[#B6C0CC]">{e.contractType === "indefinite" ? "Indefinite" : "Fixed-term"}</td>
                  <td className="px-4 py-3.5 text-[#B6C0CC]">
                    {e.payType === "hourly" ? <>{eur(e.hourlyRate ?? 0)}/hr · {e.hoursPerWeek} h/week</> : <>{eur(e.monthlySalary ?? 0)}/month</>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[12.5px] text-[#B6C0CC]">{maskIban(e.iban)}</td>
                  <td className="px-4 py-3.5 text-[#B6C0CC]">{fmtDate(e.startDate)}</td>
                  <td className="px-5 py-3.5"><StatusPill status={e.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-start gap-2 border-t border-[#BED2E6]/8 bg-[#16212D]/60 px-5 py-3 text-[12px] leading-relaxed text-[#7E8997]">
          <Icon name="lock" size={13} className="mt-[2px] shrink-0" />
          IBANs and personal data are field-masked in lists. Full values are shown only on the employee record, and access is audited.
        </div>
      </Card>
    </div>
  );
}
