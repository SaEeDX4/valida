"use client";
import React from "react";

/* ------------------------------- icons (inline SVG, stroke style) -------- */
const P: Record<string, React.ReactNode> = {
  grid: (<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>),
  users: (<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" /><path d="M16 5.2a3.5 3.5 0 0 1 0 5.9M18.4 15.4c1.7.7 2.8 2.1 3.1 4.1" /></>),
  wallet: (<><path d="M3 7a2 2 0 0 1 2-2h13a1 1 0 0 1 1 1v1" /><path d="M3 7v10a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2Z" /><circle cx="16.5" cy="14" r="1.2" fill="currentColor" stroke="none" /></>),
  file: (<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" /><path d="M14 3v5h5" /><path d="M9 13h6M9 17h6" /></>),
  bank: (<><path d="M3 9.5 12 4l9 5.5" /><path d="M4 9.5V20M20 9.5V20M8.5 12v5M12 12v5M15.5 12v5" /><path d="M2.5 20h19" /></>),
  scroll: (<><path d="M8 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8" /><path d="M8 3a2.5 2.5 0 0 0 0 5h11" /><path d="M8 21a2.5 2.5 0 0 1-2.5-2.5V5.5" /><path d="M11 12h6M11 16h6" /></>),
  settings: (<><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1" /></>),
  shield: (<><path d="M12 3l7 2.6v5.2c0 4.6-3 8.4-7 10.2-4-1.8-7-5.6-7-10.2V5.6Z" /><path d="m9.2 11.8 2 2 3.6-3.8" /></>),
  calendar: (<><rect x="3.5" y="5" width="17" height="16" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>),
  clock: (<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>),
  alert: (<><path d="M12 3.5 22 20H2Z" /><path d="M12 10v4.5" /><circle cx="12" cy="17.2" r="0.6" fill="currentColor" /></>),
  check: (<><path d="m4.5 12.5 5 5 10-11" /></>),
  lock: (<><rect x="5" y="10.5" width="14" height="9.5" rx="2" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></>),
  printer: (<><path d="M7 8V3.5h10V8" /><rect x="4" y="8" width="16" height="8" rx="2" /><path d="M7 13.5h10v7H7z" /></>),
  logout: (<><path d="M14 4h-7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7" /><path d="M10 12h11M18 8.5 21.5 12 18 15.5" /></>),
  arrow: (<><path d="M4 12h15M14 6l6 6-6 6" /></>),
  scale: (<><path d="M12 3v18M6 21h12" /><path d="M12 6 5 7l-2.2 5a3.8 3.8 0 0 0 6.4 0L7 7M12 6l7 1 2.2 5a3.8 3.8 0 0 1-6.4 0L12.8 7" /></>),
  download: (<><path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5" /><path d="M4 17.5v1.7A1.8 1.8 0 0 0 5.8 21h12.4a1.8 1.8 0 0 0 1.8-1.8v-1.7" /></>),
  copy: (<><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>),
  sun: (<><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5 5l1.6 1.6M17.4 17.4 19 19M19 5l-1.6 1.6M6.6 17.4 5 19" /></>),
  send: (<><path d="M21 3 10.2 13.8M21 3l-6.8 18-3.4-7.2L3.6 10.4Z" /></>),
  search: (<><circle cx="11" cy="11" r="7" /><path d="m20.5 20.5-4.6-4.6" /></>),
  bell: (<><path d="M6 9.5a6 6 0 0 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13.5 6 9.5" /><path d="M10 19a2.2 2.2 0 0 0 4 0" /></>),
  x: (<><path d="M5 5l14 14M19 5 5 19" /></>),
  chevD: (<><path d="m6 9.5 6 6 6-6" /></>),
  chevR: (<><path d="m9.5 6 6 6-6 6" /></>),
  chevL: (<><path d="m14.5 6-6 6 6 6" /></>),
  sort: (<><path d="M8 5v14M8 19l-3.5-3.5M8 19l3.5-3.5M16 19V5M16 5l-3.5 3.5M16 5l3.5 3.5" /></>),
  refresh: (<><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 3.5V8h-4.5" /></>),
  plus: (<><path d="M12 5v14M5 12h14" /></>),
  sliders: (<><path d="M5 7h9M18 7h1M5 12h3M12 12h7M5 17h11" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="17" r="2" /></>),
  eye: (<><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>),
  link: (<><path d="M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7-7.1L11 6" /><path d="M14 10a5 5 0 0 0-7.1 0L4.5 12.4a5 5 0 0 0 7 7.1L13 18" /></>),
  info: (<><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5" /><circle cx="12" cy="8" r="0.6" fill="currentColor" /></>),
  command: (<><path d="M9 9V6.5A2.5 2.5 0 1 0 6.5 9H9ZM9 9v6M9 15v2.5A2.5 2.5 0 1 1 6.5 15H9ZM15 9h2.5A2.5 2.5 0 1 0 15 6.5V9ZM15 9v6M15 15h-6M15 15v2.5a2.5 2.5 0 1 0 2.5-2.5H15Z" /></>),
  flag: (<><path d="M5 21V4" /><path d="M5 4.5c4-2 7 2 12 0v9c-5 2-8-2-12 0" /></>),
  menu: (<><path d="M4 7h16M4 12h16M4 17h16" /></>),
};

export function Icon({ name, size = 20, className = "" }: { name: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {P[name] ?? null}
    </svg>
  );
}

/* --------------------------------- cards ---------------------------------- */
export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl bg-[#0E151D] shadow-[0_1px_2px_rgba(0,0,0,0.45),0_14px_34px_-16px_rgba(0,0,0,0.6)] ring-1 ring-[#BED2E6]/10 ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight text-[#F4F7FA]">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-sm text-[#B6C0CC]">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/* --------------------------- restricted notice ----------------------------- */
export function Restricted({ what = "This area" }: { what?: string }) {
  return (
    <Card className="p-10 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8B34D]/10 text-[#E8B34D] ring-1 ring-[#E8B34D]/25">
        <Icon name="lock" size={26} />
      </div>
      <h2 className="text-lg font-semibold text-[#F4F7FA]">{what} is restricted</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[#B6C0CC]">
        Employee self-service accounts can only see their own payslips, leave and contract data.
        Company-wide payroll, filings and other employees' records are limited to Super Admin, Finance and Manager roles.
      </p>
    </Card>
  );
}

/* --------------------------------- pills ---------------------------------- */
const PILL: Record<string, string> = {
  green: "bg-[#39C993]/10 text-[#39C993] ring-[#39C993]/30",
  blue: "bg-[#087EF7]/8 text-[#66B3FF] ring-[#087EF7]/20",
  amber: "bg-[#E8B34D]/10 text-[#E8B34D] ring-[#E8B34D]/30",
  red: "bg-[#FF667C]/10 text-[#FF667C] ring-[#FF667C]/30",
  slate: "bg-[#16212D] text-[#B6C0CC] ring-[#BED2E6]/15",
  navy: "bg-[#16212D] text-[#F4F7FA] ring-[#BED2E6]/25",
};
export function Pill({ tone = "slate", children }: { tone?: keyof typeof PILL; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${PILL[tone]}`}>
      {children}
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  switch (status) {
    case "active": return <Pill tone="green"><span className="h-1.5 w-1.5 rounded-full bg-[#39C993]/100" />Active</Pill>;
    case "cross-border-unresolved": return <Pill tone="amber"><Icon name="alert" size={12} />Cross-Border — Unresolved</Pill>;
    case "on-leave": return <Pill tone="slate">On leave</Pill>;
    case "calculated": return <Pill tone="blue">Calculated</Pill>;
    case "approved": return <Pill tone="green"><Icon name="check" size={12} />Approved</Pill>;
    case "locked": return <Pill tone="navy"><Icon name="lock" size={11} />Locked</Pill>;
    case "generated": return <Pill tone="blue"><Icon name="file" size={11} />Generated</Pill>;
    case "uploaded": return <Pill tone="slate"><Icon name="send" size={11} />Uploaded — awaiting acceptance</Pill>;
    case "accepted": return <Pill tone="green"><Icon name="check" size={12} />Accepted</Pill>;
    case "pending": return <Pill tone="amber"><Icon name="clock" size={11} />Pending decision</Pill>;
    case "rejected": return <Pill tone="red">Rejected</Pill>;
    default: return <Pill>{status}</Pill>;
  }
}

/* ------------------------------- buttons ---------------------------------- */
export function PrimaryButton({ children, onClick, disabled, className = "" }: {
  children: React.ReactNode; onClick?: () => void; disabled?: boolean; className?: string;
}) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={`inline-flex items-center gap-2 rounded-xl bg-[#087EF7] px-4 py-2.5 text-sm font-semibold text-[#F4F7FA] shadow-[0_6px_16px_-6px_rgba(8,126,247,0.55)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none ${className}`}>
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick, className = "" }: {
  children: React.ReactNode; onClick?: () => void; className?: string;
}) {
  return (
    <button onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-xl bg-[#0E151D] px-4 py-2.5 text-sm font-semibold text-[#F4F7FA] ring-1 ring-[#BED2E6]/15 transition hover:bg-[#16212D] active:scale-[0.98] ${className}`}>
      {children}
    </button>
  );
}

/* ------------------------- table primitives (spec) -------------------------
   Header 40px, sticky; header text 11px/600 uppercase; numbers right-aligned
   with tabular figures; rows never centre-aligned (Material/Fluent law). */
export const TH = "h-10 px-3 align-middle text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997] whitespace-nowrap";
export const THR = `${TH} text-right`;
export const TD = "px-3 py-2.5 align-middle text-[13px] text-[#B6C0CC]";
export const TDR = `${TD} text-right font-medium text-[#F4F7FA] tabular-nums`;
export const ROW = "border-t border-[#BED2E6]/8 transition hover:bg-[#16212D]/60";

/* -------------------------------- skeleton --------------------------------- */
/* Skeletons mirror the final layout — never a full-screen spinner (Apple R19). */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-[#16212D] ${className}`} aria-hidden />;
}

/* ------------------------------- empty state ------------------------------- */
/* Formula: symbol + title + one-line explanation + primary action (Apple R21). */
export function EmptyState({ icon = "info", title, body, action }: {
  icon?: string; title: string; body: string; action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#16212D] text-[#7E8997] ring-1 ring-[#BED2E6]/12">
        <Icon name={icon} size={22} />
      </div>
      <h3 className="text-[15px] font-semibold text-[#F4F7FA]">{title}</h3>
      <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-[#B6C0CC]">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* --------------------------------- drawer ---------------------------------- */
/* Azure blade / Apple inspector pattern: detail beside the list, context kept. */
export function Drawer({ open, onClose, title, sub, children, width = 520 }: {
  open: boolean; onClose: () => void; title: string; sub?: string;
  children: React.ReactNode; width?: number;
}) {
  React.useEffect(() => {
    if (!open) return;
    const fn = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 print:hidden" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close panel" onClick={onClose} className="absolute inset-0 h-full w-full cursor-default bg-[#05070A]/70 backdrop-blur-[2px]" />
      <div className="absolute right-0 top-0 flex h-full flex-col bg-[#0E151D] shadow-[-24px_0_48px_-24px_rgba(0,0,0,0.8)] ring-1 ring-[#BED2E6]/15"
        style={{ width: `min(${width}px, 100vw)` }}>
        <div className="flex items-start justify-between gap-3 border-b border-[#BED2E6]/10 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-[16px] font-semibold text-[#F4F7FA]">{title}</h2>
            {sub && <p className="mt-0.5 truncate text-[12.5px] text-[#7E8997]">{sub}</p>}
          </div>
          <button onClick={onClose} aria-label="Close"
            className="rounded-lg p-1.5 text-[#7E8997] transition hover:bg-[#BED2E6]/10 hover:text-[#F4F7FA]">
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="nice-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

/* --------------------------------- dialog ---------------------------------- */
/* Rationed: blocking, consequential decisions only. Headline is a specific
   question; buttons are outcome verbs, confirm closest to the edge (M3 R16). */
export function Dialog({ open, onClose, title, body, confirmLabel, onConfirm, confirmDisabled, danger }: {
  open: boolean; onClose: () => void; title: string; body: React.ReactNode;
  confirmLabel: string; onConfirm: () => void; confirmDisabled?: boolean; danger?: boolean;
}) {
  React.useEffect(() => {
    if (!open) return;
    const fn = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 print:hidden" role="alertdialog" aria-modal="true" aria-label={title}>
      <button aria-label="Dismiss" onClick={onClose} className="absolute inset-0 h-full w-full cursor-default bg-[#05070A]/70 backdrop-blur-[2px]" />
      <div className="relative w-full max-w-[440px] rounded-2xl bg-[#121B25] p-6 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.8)] ring-1 ring-[#BED2E6]/15">
        <h2 className="text-[16px] font-semibold leading-snug text-[#F4F7FA]">{title}</h2>
        <div className="mt-2.5 text-[13.5px] leading-relaxed text-[#B6C0CC]">{body}</div>
        <div className="mt-6 flex justify-end gap-2.5">
          <GhostButton onClick={onClose}>Back</GhostButton>
          <button onClick={onConfirm} disabled={confirmDisabled}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[#F4F7FA] transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${danger ? "bg-[#FF667C] shadow-[0_6px_16px_-6px_rgba(255,102,124,0.55)]" : "bg-[#087EF7] shadow-[0_6px_16px_-6px_rgba(8,126,247,0.55)] hover:brightness-110"}`}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ form fields -------------------------------- */
/* Persistent labels always — a placeholder is never the only label (Apple R18). */
export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-semibold text-[#B6C0CC]">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11.5px] text-[#7E8997]">{hint}</span>}
    </label>
  );
}
export const INPUT = "w-full rounded-xl bg-[#0E151D] px-3 py-2.5 text-[13.5px] text-[#F4F7FA] ring-1 ring-[#BED2E6]/15 transition placeholder:text-[#7E8997] focus:outline-none focus:ring-2 focus:ring-[#087EF7]";
export const SELECT = `${INPUT} appearance-none pr-8`;

/* ------------------------------ detail rows -------------------------------- */
export function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <span className="shrink-0 text-[12px] font-medium text-[#7E8997]">{label}</span>
      <span className="text-right text-[13px] font-medium text-[#F4F7FA]">{children}</span>
    </div>
  );
}

/* -------------------------------- avatar ----------------------------------- */
/* One restrained brand treatment for every avatar: the manual reserves
   status colours for state, so initials never cycle green/pink/amber. */
const AV_COLORS = ["from-[#16212D] to-[#087EF7]"];
export function Avatar({ name, idx = 0, size = 40 }: { name: string; idx?: number; size?: number }) {
  const initials = name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-semibold text-[#F4F7FA] shadow-inner ${AV_COLORS[idx % AV_COLORS.length]}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {initials}
    </div>
  );
}
