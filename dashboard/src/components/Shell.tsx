"use client";
import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { Icon, Avatar } from "./ui";

/* Role visibility: an Employee (self-service) must never see other
   employees' data, so admin surfaces are hidden from that role entirely —
   and each admin page also guards itself (see the pages). */
const ADMIN_ROLES = ["Super Admin", "Finance", "Manager"];
const NAV: { href: string; label: string; icon: string; roles?: string[] }[] = [
  { href: "/", label: "Dashboard", icon: "grid" },
  { href: "/employees", label: "Employees", icon: "users", roles: ADMIN_ROLES },
  { href: "/payroll", label: "Payroll Runs", icon: "wallet", roles: ADMIN_ROLES },
  { href: "/payslips", label: "Payslips", icon: "file" },
  { href: "/filings", label: "Filings — GPM313 / SAM", icon: "send", roles: ADMIN_ROLES },
  { href: "/leave", label: "Leave", icon: "sun" },
  { href: "/bank", label: "Bank — Revolut", icon: "bank", roles: ADMIN_ROLES },
  { href: "/audit", label: "Audit Log", icon: "scroll", roles: ADMIN_ROLES },
  { href: "/settings", label: "Tax Rules & Settings", icon: "settings" },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, ready, logout } = useStore();

  const isLogin = pathname === "/login";

  useEffect(() => {
    if (ready && !user && !isLogin) router.replace("/login");
    if (ready && user && isLogin) router.replace("/");
  }, [ready, user, isLogin, router]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#05070A]">
        <div className="flex flex-col items-center gap-4 text-[#F4F7FA]">
          {/* Official Valida logo master (white) — used intact, never redrawn */}
          <img src="/brand/valida-logo-white.png" alt="VALIDA" className="h-[97px] w-auto animate-pulse" />
          <span className="text-sm font-medium tracking-wide text-[#7E8997]">Loading Valida…</span>
        </div>
      </div>
    );
  }

  if (isLogin || !user) return <>{children}</>;

  return (
    <div className="min-h-screen bg-[#05070A] text-[#F4F7FA] lg:flex">
      {/* Sidebar */}
      <aside className="print:hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[280px] lg:shrink-0 lg:flex-col bg-[#0E151D] text-[#F4F7FA] lg:border-r lg:border-[#BED2E6]/10">
        {/* Brand header — desktop sidebar only; on mobile the top bar carries the logo */}
        <div className="hidden px-5 pb-2 pt-6 lg:block">
          {/* Official Valida logo master (white on dark) — intact, with clear space */}
          <img src="/brand/valida-logo-white.png" alt="VALIDA" className="h-[116px] w-auto" />
          <div className="mt-3 text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#7E8997]">Management Console</div>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 py-4 lg:flex-1 lg:flex-col lg:overflow-visible">
          {NAV.filter((item) => !item.roles || (user && item.roles.includes(user.role))).map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href}
                className={`group flex items-center gap-3 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  active
                    ? "bg-[#087EF7]/15 text-[#F4F7FA] ring-1 ring-[#087EF7]/30"
                    : "text-[#B6C0CC] hover:bg-[#BED2E6]/8 hover:text-[#F4F7FA]"
                }`}>
                <Icon name={item.icon} size={19} className={active ? "text-[#66B3FF]" : "text-[#7E8997] group-hover:text-[#66B3FF]"} />
                {item.label}
                {item.href === "/bank" && (
                  <span className="ml-auto rounded-full bg-[#E8B34D]/15 px-2 py-0.5 text-[10px] font-semibold text-[#E8B34D] ring-1 ring-[#E8B34D]/30">Phase 2</span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="hidden border-t border-[#BED2E6]/10 p-4 lg:block">
          <div className="rounded-xl bg-[#121B25] p-3 ring-1 ring-[#BED2E6]/10">
            <div className="flex items-center gap-3">
              <Avatar name={user.name} idx={1} size={38} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{user.name}</div>
                <div className="truncate text-[11px] text-[#7E8997]">{user.role}</div>
              </div>
            </div>
            <button onClick={() => { logout(); router.push("/login"); }}
              className="mt-2.5 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[12px] font-medium text-[#7E8997] transition hover:bg-[#BED2E6]/10 hover:text-[#F4F7FA]">
              <Icon name="logout" size={15} /> Sign out
            </button>
          </div>
          <p className="mt-3 px-1 text-[10.5px] leading-relaxed text-[#7E8997]">
            Local demo build — sample data only. Real authentication & database arrive with production integration.
          </p>
        </div>
      </aside>

      {/* Main */}
      <main className="min-w-0 flex-1">
        {/* Mobile header (sidebar user card is desktop-only). The package ships
            no horizontal/shield-only master and forbids cropping the lockup,
            so the stacked lockup is carried at the manual's provisional
            digital minimum (140 px artwork width, Manual p.98) in a brand
            band, with the user row beneath it. */}
        <div className="sticky top-0 z-20 border-b border-[#BED2E6]/10 bg-[#0E151D] text-[#F4F7FA] lg:hidden print:hidden">
          <div className="flex justify-center px-4 pb-1.5 pt-4">
            {/* Official Valida logo master (white on dark) — intact, with clear space */}
            <img src="/brand/valida-logo-white.png" alt="VALIDA" className="h-[97px] w-auto" />
          </div>
          <div className="flex items-center gap-3 px-4 pb-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12px] font-medium text-[#B6C0CC]">{user.name} · {user.role}</div>
            </div>
            <button onClick={() => { logout(); router.push("/login"); }} title="Sign out"
              className="rounded-lg p-2 text-[#7E8997] transition hover:bg-[#BED2E6]/10 hover:text-[#F4F7FA]">
              <Icon name="logout" size={17} />
            </button>
          </div>
        </div>
        <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-9 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
