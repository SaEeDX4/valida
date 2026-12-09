"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { deriveNotifications, reconExceptions } from "@/lib/notifications";
import { Icon, Avatar } from "./ui";
import Palette from "./Palette";
import { ToastProvider } from "./Toast";

/* Role visibility: an Employee (self-service) must never see other
   employees' data, so admin surfaces are hidden from that role entirely —
   and each admin page also guards itself (see the pages). */
const ADMIN_ROLES = ["Super Admin", "Finance", "Manager"];

interface NavItem { href: string; label: string; icon: string; roles?: string[]; badge?: number }
interface NavGroup { title: string; items: NavItem[] }

const TITLES: [string, string][] = [
  ["/employees", "Employees"], ["/payroll", "Payroll Runs"], ["/payslips", "Payslips"],
  ["/filings", "Filings — GPM313 / SAM"], ["/leave", "Leave"], ["/bank", "Bank — Revolut Business"],
  ["/audit", "Audit Log"], ["/settings", "Tax Rules & Settings"], ["/", "Overview"],
];

function pageTitle(pathname: string): string {
  for (const [prefix, title] of TITLES) {
    if (prefix === "/" ? pathname === "/" : pathname.startsWith(prefix)) return title;
  }
  return "Overview";
}

const SEVERITY_ICON: Record<string, string> = { danger: "text-[#FF667C]", warning: "text-[#E8B34D]", info: "text-[#66B3FF]", success: "text-[#39C993]" };

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const store = useStore();
  const { user, ready, logout } = store;
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const isLogin = pathname === "/login";

  useEffect(() => {
    if (ready && !user && !isLogin) router.replace("/login");
    if (ready && user && isLogin) router.replace("/");
  }, [ready, user, isLogin, router]);

  // Global keys: Cmd/Ctrl+K palette, "?" shortcuts (Linear/Stripe pattern).
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPaletteOpen((o) => !o); }
      else if (e.key === "?" && !typing) { e.preventDefault(); setShortcutsOpen(true); }
      else if (e.key === "Escape") { setBellOpen(false); setMenuOpen(false); }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);

  // Close dropdowns on outside click.
  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  const notifications = useMemo(() => (user ? deriveNotifications(store) : []), [store, user]);
  const unread = notifications.filter((n) => !store.readNotificationIds.includes(n.id));

  const nav = useMemo<NavGroup[]>(() => {
    if (!user) return [];
    const approvalCount = store.runs.filter((r) => r.status === "calculated" && r.createdBy !== user.id).length;
    const leaveCount = store.leaveRequests.filter((r) => r.status === "pending" && r.employeeId !== user.employeeId).length;
    const bankExceptions = user.role !== "Employee" ? reconExceptions(store).length : 0;
    const groups: NavGroup[] = [
      { title: "Operations", items: [
        { href: "/", label: "Overview", icon: "grid" },
        { href: "/payroll", label: "Payroll Runs", icon: "wallet", roles: ADMIN_ROLES, badge: approvalCount },
        { href: "/payslips", label: "Payslips", icon: "file" },
      ]},
      { title: "People", items: [
        { href: "/employees", label: "Employees", icon: "users", roles: ADMIN_ROLES },
        { href: "/leave", label: "Leave", icon: "sun", badge: user.role !== "Employee" ? leaveCount : 0 },
      ]},
      { title: "Money", items: [
        { href: "/bank", label: "Bank", icon: "bank", roles: ADMIN_ROLES, badge: bankExceptions },
      ]},
      { title: "Compliance", items: [
        { href: "/filings", label: "Filings — GPM313 / SAM", icon: "send", roles: ADMIN_ROLES },
      ]},
      { title: "System", items: [
        { href: "/settings", label: "Tax Rules", icon: "settings" },
        { href: "/audit", label: "Audit Log", icon: "scroll", roles: ADMIN_ROLES },
      ]},
    ];
    return groups
      .map((g) => ({ ...g, items: g.items.filter((i) => !i.roles || i.roles.includes(user.role)) }))
      .filter((g) => g.items.length > 0);
  }, [store, user]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#05070A]">
        <div className="flex flex-col items-center gap-4 text-[#F4F7FA]">
          <img src="/brand/valida-logo-white.png" alt="VALIDA" className="h-[97px] w-auto animate-pulse" />
          <span className="text-sm font-medium tracking-wide text-[#7E8997]">Loading Valida…</span>
        </div>
      </div>
    );
  }

  if (isLogin || !user) return <ToastProvider>{children}</ToastProvider>;

  const bankStatus = store.bank.connection.status;
  const bankChip = bankStatus === "connected"
    ? { dot: "bg-[#39C993]", text: "Bank · Demo data" }
    : bankStatus === "auth-expired"
      ? { dot: "bg-[#FF667C]", text: "Bank · Action needed" }
      : { dot: "bg-[#E8B34D]", text: "Bank · Check sync" };

  const navLink = (item: NavItem) => {
    const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
    return (
      <Link key={item.href} href={item.href}
        className={`group flex items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 py-[7px] text-[13.5px] font-medium transition ${
          active ? "bg-[#087EF7]/15 text-[#F4F7FA] ring-1 ring-[#087EF7]/25" : "text-[#B6C0CC] hover:bg-[#BED2E6]/8 hover:text-[#F4F7FA]"
        }`}>
        <Icon name={item.icon} size={17} className={active ? "text-[#66B3FF]" : "text-[#7E8997] group-hover:text-[#66B3FF]"} />
        <span className="flex-1">{item.label}</span>
        {!!item.badge && (
          <span className="rounded-full bg-[#E8B34D]/15 px-1.5 py-px text-[10.5px] font-semibold text-[#E8B34D] ring-1 ring-[#E8B34D]/30">{item.badge}</span>
        )}
      </Link>
    );
  };

  return (
    <ToastProvider>
      <div className="min-h-screen bg-[#05070A] text-[#F4F7FA] lg:flex">
        {/* Sidebar — destinations only (Apple R1/R2): no actions, no widgets. */}
        <aside className="print:hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col bg-[#0E151D] lg:border-r lg:border-[#BED2E6]/10">
          <div className="hidden px-5 pb-1 pt-5 lg:block">
            {/* Official Valida logo master (white on dark) — intact, with clear space */}
            <img src="/brand/valida-logo-white.png" alt="VALIDA" className="h-[116px] w-auto" />
            <div className="mt-2.5 text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#7E8997]">Management Console</div>
          </div>
          <nav className="hidden flex-1 flex-col gap-4 overflow-y-auto px-3 py-4 lg:flex" aria-label="Main">
            {nav.map((g) => (
              <div key={g.title}>
                <div className="px-2.5 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">{g.title}</div>
                <div className="flex flex-col gap-0.5">{g.items.map(navLink)}</div>
              </div>
            ))}
          </nav>
          <p className="hidden px-5 pb-4 pt-2 text-[10.5px] leading-relaxed text-[#7E8997] lg:block">
            Local demo build — sample data only. Real authentication &amp; database arrive with production integration.
          </p>
        </aside>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile brand band (manual: no cropped/shield-only lockup exists, so
              the stacked master rides at the 140px provisional floor). */}
          <div className="border-b border-[#BED2E6]/10 bg-[#0E151D] lg:hidden print:hidden">
            <div className="flex justify-center px-4 pb-1 pt-4">
              <img src="/brand/valida-logo-white.png" alt="VALIDA" className="h-[97px] w-auto" />
            </div>
            <nav className="flex gap-1 overflow-x-auto px-3 pb-3" aria-label="Main">
              {nav.flatMap((g) => g.items).map(navLink)}
            </nav>
          </div>

          {/* Top bar — 64px: title · search · bank chip · bell · user (Azure/M3). */}
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-[#BED2E6]/10 bg-[#05070A]/92 px-4 backdrop-blur sm:px-6 lg:px-8 print:hidden">
            <h1 className="hidden shrink-0 font-display text-[17px] font-semibold tracking-tight text-[#F4F7FA] md:block">{pageTitle(pathname)}</h1>
            <div className="flex flex-1 justify-center px-2">
              <button onClick={() => setPaletteOpen(true)}
                className="flex h-9 w-full max-w-[420px] items-center gap-2.5 rounded-lg bg-[#0E151D] px-3 text-[13px] text-[#7E8997] ring-1 ring-[#BED2E6]/12 transition hover:ring-[#BED2E6]/25">
                <Icon name="search" size={15} />
                <span className="flex-1 text-left">Search or command…</span>
                <kbd className="rounded bg-[#16212D] px-1.5 py-0.5 font-mono text-[10px] ring-1 ring-[#BED2E6]/15">⌘K</kbd>
              </button>
            </div>
            {user.role !== "Employee" && (
              <Link href="/bank" className="hidden shrink-0 items-center gap-2 rounded-full bg-[#0E151D] py-1.5 pl-3 pr-3.5 text-[12px] font-medium text-[#B6C0CC] ring-1 ring-[#BED2E6]/12 transition hover:text-[#F4F7FA] sm:flex">
                <span className={`h-2 w-2 rounded-full ${bankChip.dot}`} /> {bankChip.text}
              </Link>
            )}
            {/* Notification centre */}
            <div className="relative shrink-0" ref={bellRef}>
              <button onClick={() => setBellOpen((o) => !o)} aria-label="Notifications"
                className="relative rounded-lg p-2 text-[#B6C0CC] transition hover:bg-[#BED2E6]/10 hover:text-[#F4F7FA]">
                <Icon name="bell" size={19} />
                {unread.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E8B34D] px-1 text-[9.5px] font-semibold text-[#05070A]">{unread.length}</span>
                )}
              </button>
              {bellOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] w-[min(380px,calc(100vw-24px))] overflow-hidden rounded-2xl bg-[#121B25] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.8)] ring-1 ring-[#BED2E6]/15">
                  <div className="flex items-center justify-between border-b border-[#BED2E6]/10 px-4 py-3">
                    <span className="text-[13px] font-semibold text-[#F4F7FA]">Notifications</span>
                    {unread.length > 0 && (
                      <button onClick={() => store.markNotificationsRead(notifications.map((n) => n.id))}
                        className="text-[12px] font-semibold text-[#66B3FF] hover:underline">Mark all read</button>
                    )}
                  </div>
                  <div className="nice-scroll max-h-[50vh] overflow-y-auto">
                    {notifications.length === 0 && (
                      <p className="px-4 py-8 text-center text-[13px] text-[#7E8997]">Nothing needs your attention right now.</p>
                    )}
                    {notifications.map((n) => (
                      <Link key={n.id} href={n.href}
                        onClick={() => { store.markNotificationsRead([n.id]); setBellOpen(false); }}
                        className={`flex gap-3 border-b border-[#BED2E6]/6 px-4 py-3 transition hover:bg-[#16212D]/70 ${store.readNotificationIds.includes(n.id) ? "opacity-55" : ""}`}>
                        <Icon name={n.icon} size={17} className={`mt-0.5 shrink-0 ${SEVERITY_ICON[n.severity]}`} />
                        <span className="min-w-0">
                          <span className="block text-[13px] font-semibold leading-snug text-[#F4F7FA]">{n.title}</span>
                          <span className="mt-0.5 block text-[12px] leading-snug text-[#B6C0CC]">{n.detail}</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {/* User menu */}
            <div className="relative shrink-0" ref={menuRef}>
              <button onClick={() => setMenuOpen((o) => !o)} aria-label="Account menu"
                className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 transition hover:bg-[#BED2E6]/10">
                <Avatar name={user.name} size={30} />
                <span className="hidden text-left xl:block">
                  <span className="block max-w-[140px] truncate text-[12.5px] font-semibold leading-tight text-[#F4F7FA]">{user.name}</span>
                  <span className="block text-[10.5px] leading-tight text-[#7E8997]">{user.role}</span>
                </span>
                <Icon name="chevD" size={14} className="text-[#7E8997]" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] w-60 overflow-hidden rounded-2xl bg-[#121B25] py-1.5 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.8)] ring-1 ring-[#BED2E6]/15">
                  <div className="border-b border-[#BED2E6]/10 px-4 py-2.5">
                    <div className="text-[13px] font-semibold text-[#F4F7FA]">{user.name}</div>
                    <div className="text-[11.5px] text-[#7E8997]">{user.title} · {user.role}</div>
                  </div>
                  <button onClick={() => { setShortcutsOpen(true); setMenuOpen(false); }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13px] text-[#B6C0CC] transition hover:bg-[#16212D] hover:text-[#F4F7FA]">
                    <Icon name="command" size={15} className="text-[#7E8997]" /> Keyboard shortcuts
                  </button>
                  <button onClick={() => { store.resetDemo(); setMenuOpen(false); router.push("/login"); }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13px] text-[#B6C0CC] transition hover:bg-[#16212D] hover:text-[#F4F7FA]">
                    <Icon name="refresh" size={15} className="text-[#7E8997]" /> Reset demo data
                  </button>
                  <button onClick={() => { logout(); setMenuOpen(false); router.push("/login"); }}
                    className="flex w-full items-center gap-2.5 border-t border-[#BED2E6]/10 px-4 py-2.5 text-left text-[13px] text-[#B6C0CC] transition hover:bg-[#16212D] hover:text-[#F4F7FA]">
                    <Icon name="logout" size={15} className="text-[#7E8997]" /> Sign out
                  </button>
                </div>
              )}
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>

      <Palette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      {/* Shortcuts overlay (?) */}
      {shortcutsOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 print:hidden" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
          <button aria-label="Close" onClick={() => setShortcutsOpen(false)} className="absolute inset-0 h-full w-full cursor-default bg-[#05070A]/70 backdrop-blur-[2px]" />
          <div className="relative w-full max-w-[420px] rounded-2xl bg-[#121B25] p-6 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.8)] ring-1 ring-[#BED2E6]/15">
            <h2 className="text-[16px] font-semibold text-[#F4F7FA]">Keyboard shortcuts</h2>
            <div className="mt-4 space-y-2.5 text-[13px] text-[#B6C0CC]">
              {[
                ["⌘K / Ctrl+K", "Command palette — search everything, run any action"],
                ["?", "This shortcuts list"],
                ["Esc", "Close palette, panel or dialog"],
                ["↑ ↓ ↵", "Navigate and open palette results"],
                ["J / K", "Move between employee rows in a payroll run"],
                ["E", "Expand the selected row's calculation breakdown (run review)"],
              ].map(([k, label]) => (
                <div key={k} className="flex items-center gap-3">
                  <kbd className="w-24 shrink-0 rounded-md bg-[#16212D] px-2 py-1 text-center font-mono text-[11px] text-[#F4F7FA] ring-1 ring-[#BED2E6]/15">{k}</kbd>
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <button onClick={() => setShortcutsOpen(false)} className="mt-6 w-full rounded-xl bg-[#0E151D] py-2.5 text-sm font-semibold text-[#F4F7FA] ring-1 ring-[#BED2E6]/15 transition hover:bg-[#16212D]">Done</button>
          </div>
        </div>
      )}
    </ToastProvider>
  );
}
