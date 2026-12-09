"use client";
import { useRouter } from "next/navigation";
import { USERS, useStore } from "@/lib/store";
import { Avatar, Icon } from "@/components/ui";

const ROLE_BLURB: Record<string, string> = {
  "Super Admin": "Full access — people, payroll, approvals, audit, settings.",
  Finance: "Payroll preparation, approvals (four-eyes), filings and reports.",
  Manager: "Team overview, payroll review, deadlines.",
  Employee: "Self-service — only your own payslips and records.",
};

export default function LoginPage() {
  const { login } = useStore();
  const router = useRouter();

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#05070A] px-4 py-10">
      {/* ambient background — official accent at low intensity on the brand canvas */}
      <div className="pointer-events-none absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full bg-[#087EF7]/20 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-48 -right-32 h-[520px] w-[520px] rounded-full bg-[#66B3FF]/10 blur-[140px]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{ backgroundImage: "linear-gradient(#BED2E6 1px, transparent 1px), linear-gradient(90deg, #BED2E6 1px, transparent 1px)", backgroundSize: "56px 56px" }} />

      <div className="relative w-full max-w-[430px]">
        <div className="mb-7 flex flex-col items-center text-center text-[#F4F7FA]">
          {/* Official Valida logo master (white on dark) — intact, never redrawn */}
          <img src="/brand/valida-logo-white.png" alt="VALIDA" className="h-[194px] w-auto" />
          <p className="mt-4 text-sm text-[#B6C0CC]">Management Console — sign in to continue</p>
        </div>

        <div className="rounded-2xl bg-[#0E151D] p-6 shadow-2xl shadow-black/60 ring-1 ring-[#BED2E6]/12">
          <div className="mb-4 flex items-start gap-3 rounded-2xl bg-[#E8B34D]/10 px-4 py-3 text-[12.5px] leading-relaxed text-[#E8B34D] ring-1 ring-[#E8B34D]/25">
            <Icon name="shield" size={17} className="mt-0.5 shrink-0 text-[#E8B34D]" />
            <span><b>Local demo sign-in.</b> Production will use real accounts with mandatory MFA. For this verification build, choose a role to enter.</span>
          </div>

          <div className="space-y-2.5">
            {USERS.map((u, i) => (
              <button key={u.id}
                onClick={() => { login(u.id); router.push("/"); }}
                className="group flex w-full items-center gap-3.5 rounded-2xl bg-[#121B25] px-4 py-3.5 text-left ring-1 ring-[#BED2E6]/10 transition-all hover:-translate-y-[1px] hover:bg-[#16212D] hover:ring-[#087EF7]/50">
                <Avatar name={u.name} idx={i} size={42} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[15px] font-semibold text-[#F4F7FA]">{u.name}</span>
                    <span className="whitespace-nowrap rounded-full bg-[#087EF7]/12 px-2 py-0.5 text-[10.5px] font-semibold text-[#66B3FF] ring-1 ring-inset ring-[#087EF7]/25">{u.role}</span>
                  </span>
                  <span className="mt-0.5 block text-[12.5px] leading-snug text-[#B6C0CC]">{ROLE_BLURB[u.role]}</span>
                </span>
                <Icon name="arrow" size={17} className="shrink-0 text-[#7E8997] transition group-hover:translate-x-0.5 group-hover:text-[#66B3FF]" />
              </button>
            ))}
          </div>

          <p className="mt-5 text-center text-[11.5px] leading-relaxed text-[#7E8997]">
            VALIDA, MB · Internal system — authorised users only.<br />Every sign-in and action is written to the audit log.
          </p>
        </div>
      </div>
    </div>
  );
}
