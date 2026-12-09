"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { eur, money } from "@/lib/format";
import { Icon } from "./ui";

/**
 * Command palette (Linear/Stripe pattern): Cmd/Ctrl+K, fuzzy search across
 * commands AND records, recent items first, full keyboard operation.
 * Every action in the product is reachable by name from here.
 */

interface Item {
  id: string;
  group: string;
  icon: string;
  label: string;
  hint?: string;
  run: () => void;
}

function fuzzy(query: string, text: string): boolean {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (t.includes(q)) return true;
  // subsequence match
  let i = 0;
  for (const ch of t) if (ch === q[i]) i++;
  return i >= q.length;
}

export default function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const store = useStore();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setCursor(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open ]);

  const items = useMemo<Item[]>(() => {
    if (!open) return [];
    const { user, employees, runs, filings, bank, logout, refreshBankSync, resetDemo, createRun } = store;
    const go = (href: string) => () => { onClose(); router.push(href); };
    const all: Item[] = [];
    const nav: [string, string, string][] = [
      ["Overview", "/", "grid"], ["Employees", "/employees", "users"], ["Payroll Runs", "/payroll", "wallet"],
      ["Payslips", "/payslips", "file"], ["Bank — Revolut", "/bank", "bank"], ["Filings — GPM313 / SAM", "/filings", "send"],
      ["Leave", "/leave", "sun"], ["Audit Log", "/audit", "scroll"], ["Tax Rules & Settings", "/settings", "settings"],
    ];
    for (const [label, href, icon] of nav) {
      if (user?.role === "Employee" && ["/employees", "/payroll", "/bank", "/audit"].includes(href)) continue;
      all.push({ id: `nav-${href}`, group: "Go to", icon, label, run: go(href) });
    }
    const period = new Date().toISOString().slice(0, 7);
    if (user?.role !== "Employee" && !runs.some((r) => r.period === period && !r.offCycle)) {
      all.push({ id: "act-create-run", group: "Actions", icon: "plus", label: `Create ${period} payroll run`,
        hint: "Pre-calculated from contracts", run: () => { const r = createRun(period); onClose(); router.push(`/payroll/${r.id}`); } });
    }
    if (user?.role !== "Employee") {
      all.push({ id: "act-sync", group: "Actions", icon: "refresh", label: "Refresh bank sync", run: () => { refreshBankSync(); onClose(); } });
    }
    all.push({ id: "act-signout", group: "Actions", icon: "logout", label: "Sign out", run: () => { logout(); onClose(); router.push("/login"); } });
    all.push({ id: "act-reset", group: "Actions", icon: "alert", label: "Reset demo data", hint: "Restores the seed dataset", run: () => { resetDemo(); onClose(); router.push("/login"); } });

    for (const e of employees) {
      all.push({ id: `emp-${e.id}`, group: "Employees", icon: "users",
        label: `${e.firstName} ${e.lastName}`, hint: `${e.id} · ${e.title}`,
        run: go(user?.role === "Employee" ? "/payslips" : `/employees?sel=${e.id}`) });
    }
    for (const r of runs) {
      all.push({ id: `run-${r.id}`, group: "Payroll runs", icon: "wallet",
        label: `${r.period} payroll run`, hint: `${r.id} · ${r.status}`,
        run: go(`/payroll/${r.id}`) });
    }
    for (const f of filings) {
      all.push({ id: `fil-${f.id}`, group: "Filings", icon: "send",
        label: `${f.kind} — ${f.period}`, hint: `${f.status} · ${eur(f.payableTotal)}`,
        run: go("/filings") });
    }
    if (user?.role !== "Employee") {
      for (const t of [...bank.transactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 40)) {
        const leg = t.legs[0];
        all.push({ id: `tx-${t.id}`, group: "Bank transactions", icon: "bank",
          label: leg?.description ?? t.id, hint: `${t.id} · ${leg ? money(leg.amount, leg.currency) : ""} · ${t.state}`,
          run: go(`/bank?tx=${t.id}`) });
      }
    }
    return all;
  }, [open, store, onClose, router]);

  const visible = useMemo(() => {
    if (!query.trim()) {
      const commands = items.filter((i) => i.group === "Go to" || i.group === "Actions");
      const recent = items.filter((i) => i.group === "Bank transactions").slice(0, 3);
      return [...commands, ...recent.map((i) => ({ ...i, group: "Recent transactions" }))];
    }
    return items.filter((i) => fuzzy(query, `${i.label} ${i.hint ?? ""} ${i.group}`)).slice(0, 24);
  }, [items, query]);

  useEffect(() => { setCursor(0); }, [query]);

  if (!open) return null;

  const choose = (item: Item) => item.run();
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, visible.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); const it = visible[cursor]; if (it) choose(it); }
    else if (e.key === "Escape") onClose();
  };

  let lastGroup = "";
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center sm:px-4 sm:pt-[12vh] print:hidden" role="dialog" aria-modal="true" aria-label="Command palette">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 h-full w-full cursor-default bg-[#05070A]/70 backdrop-blur-[2px]" />
      {/* Full-screen search view on compact widths (M3 search pattern);
          the familiar centred modal from sm up. */}
      <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#121B25] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.85)] ring-1 ring-[#BED2E6]/20 sm:h-auto sm:max-w-[560px] sm:rounded-2xl">
        <div className="flex items-center gap-3 border-b border-[#BED2E6]/10 px-4">
          <Icon name="search" size={18} className="shrink-0 text-[#7E8997]" />
          <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKey}
            placeholder="Search people, runs, transactions — or type a command…"
            className="h-[52px] w-full bg-transparent text-[14.5px] text-[#F4F7FA] placeholder:text-[#7E8997] focus:outline-none"
            aria-label="Search or command" />
          <kbd className="shrink-0 rounded-md bg-[#16212D] px-1.5 py-0.5 font-mono text-[10.5px] text-[#7E8997] ring-1 ring-[#BED2E6]/15">ESC</kbd>
        </div>
        <div className="nice-scroll flex-1 overflow-y-auto p-2 sm:max-h-[46vh] sm:flex-none">
          {visible.length === 0 && (
            <p className="px-3 py-8 text-center text-[13px] text-[#7E8997]">No results for “{query}”. Try a name, a reference like PAY-2026-11, or an amount.</p>
          )}
          {visible.map((item, i) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return (
              <React.Fragment key={item.id}>
                {header && <div className="px-3 pb-1 pt-3 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">{header}</div>}
                <button onClick={() => choose(item)} onMouseEnter={() => setCursor(i)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${i === cursor ? "bg-[#087EF7]/15 ring-1 ring-[#087EF7]/25" : ""}`}>
                  <Icon name={item.icon} size={16} className={i === cursor ? "text-[#66B3FF]" : "text-[#7E8997]"} />
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-[#F4F7FA]">{item.label}</span>
                  {item.hint && <span className="shrink-0 truncate text-[11.5px] text-[#7E8997]">{item.hint}</span>}
                </button>
              </React.Fragment>
            );
          })}
        </div>
        <div className="flex items-center gap-4 border-t border-[#BED2E6]/10 px-4 py-2.5 text-[11px] text-[#7E8997]">
          <span><kbd className="font-mono">↑↓</kbd> navigate</span>
          <span><kbd className="font-mono">↵</kbd> open</span>
          <span><kbd className="font-mono">?</kbd> all shortcuts</span>
        </div>
      </div>
    </div>
  );
}
