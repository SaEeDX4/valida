"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useStore, expectedPayments } from "@/lib/store";
import { eur, money, fmtDate, fmtDateTime, timeAgo } from "@/lib/format";
import {
  buildLedgerRows, filterLedgerRows, ledgerTotals, cashflowBuckets, reconcilePayroll,
  reconciledTxIds, ledgerToCsv, totalPositionEur, toEur,
  TX_TYPE_LABEL, TX_STATE_LABEL, TX_STATE_NEXT,
  type LedgerFilters, type LedgerRow, type BankTransaction,
} from "@/lib/bank";
import { Card, PageHeader, Pill, PrimaryButton, GhostButton, Icon, Drawer, Dialog, EmptyState, Skeleton, TH, THR, TD, TDR, ROW, Restricted, INPUT, SELECT, Field } from "@/components/ui";
import { useToast, CopyButton, downloadTextFile } from "@/components/Toast";

const PAGE_SIZE = 15;
const CATEGORIES = ["Revenue", "Payroll", "Taxes", "Rent", "Software & hosting", "Contractors", "Travel", "Office", "Team", "Insurance", "Bank fees", "FX", "Internal transfer", "Funding", "Other"];

interface ViewDef { id: string; name: string; filters: LedgerFilters }
const BUILTIN_VIEWS: ViewDef[] = [
  { id: "all", name: "All transactions", filters: {} },
  { id: "in", name: "Money in", filters: { direction: "in" } },
  { id: "out", name: "Money out", filters: { direction: "out" } },
  { id: "payroll", name: "Payroll", filters: { payrollOnly: true } },
  { id: "taxes", name: "Taxes", filters: { category: "Taxes" } },
  { id: "unreconciled", name: "Unreconciled", filters: { unreconciledOnly: true } },
];

const STATE_TONE: Record<string, "green" | "amber" | "red" | "slate" | "blue"> = {
  completed: "green", pending: "amber", created: "blue", declined: "red", failed: "red", reverted: "slate",
};

export default function BankPage() {
  const store = useStore();
  const { user, bank, runs, employees, logAudit } = store;
  const toast = useToast();
  const params = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [viewId, setViewId] = useState("all");
  const [filters, setFilters] = useState<LedgerFilters>({});
  const [page, setPage] = useState(0);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [detailsAccountId, setDetailsAccountId] = useState<string | null>(null);
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [bulkCategory, setBulkCategory] = useState(CATEGORIES[0]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [showSave, setShowSave] = useState(false);

  // First paint shows the designed loading state (structure first, then data).
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 650);
    return () => clearTimeout(t);
  }, []);

  // Deep link from the palette: /bank?tx=TX-0001 opens the drawer.
  useEffect(() => {
    const tx = params.get("tx");
    if (tx && bank.transactions.some((t) => t.id === tx)) setSelectedTxId(tx);
  }, [params, bank.transactions]);

  const expected = useMemo(() => expectedPayments(runs, employees), [runs, employees]);
  const recon = useMemo(() => reconcilePayroll(expected, bank.transactions), [expected, bank.transactions]);
  const reconIds = useMemo(() => reconciledTxIds(recon), [recon]);
  const exceptions = recon.filter((l) => l.status !== "matched");

  const allRows = useMemo(() => buildLedgerRows(bank.transactions, bank.counterparties), [bank]);
  const filtered = useMemo(() => filterLedgerRows(allRows, filters, reconIds), [allRows, filters, reconIds]);
  const pageRows = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  // Chart currency context: the selected account's currency, else EUR.
  const chartCurrency = filters.accountId ? bank.accounts.find((a) => a.id === filters.accountId)?.currency ?? "EUR" : "EUR";
  const chartRows = filtered.filter((r) => r.currency === chartCurrency);
  const spanDays = useMemo(() => {
    if (!filters.from || !filters.to) return 62;
    return Math.max(1, Math.round((new Date(filters.to).getTime() - new Date(filters.from).getTime()) / 86400000));
  }, [filters]);
  const buckets = cashflowBuckets(chartRows, spanDays > 45 ? "week" : "day");
  // Bars stack (in over out) inside a 150px plot — scale by the stack total
  // so the tallest column (bars + label) can never overflow into the header.
  const maxBucket = Math.max(1, ...buckets.map((b) => b.moneyIn + b.moneyOut));
  const chartTotals = ledgerTotals(chartRows);

  // Footer totals per currency present in the view (never mixed silently).
  const totalsByCurrency = useMemo(() => {
    const map = new Map<string, LedgerRow[]>();
    for (const r of filtered) map.set(r.currency, [...(map.get(r.currency) ?? []), r]);
    return [...map.entries()].map(([currency, rs]) => ({ currency, totals: ledgerTotals(rs) }));
  }, [filtered]);

  // Position strip: this month vs last month, EUR-converted at labelled rates.
  const monthFigures = (ym: string) => {
    const rs = allRows.filter((r) => r.tx.createdAt.startsWith(ym) && r.tx.state === "completed");
    return {
      inflow: rs.filter((r) => r.leg.amount > 0).reduce((a, r) => a + toEur(r.leg.amount, r.currency), 0),
      outflow: rs.filter((r) => r.leg.amount < 0).reduce((a, r) => a - toEur(r.leg.amount, r.currency), 0),
    };
  };
  const dec = monthFigures("2026-12");
  const nov = monthFigures("2026-11");
  const totalPosition = totalPositionEur(bank.accounts);

  if (user?.role === "Employee") return <Restricted what="The bank module" />;

  const conn = bank.connection;

  if (conn.status === "not-connected") {
    return (
      <div>
        <PageHeader title="Bank — Revolut Business"
          sub="Read-only connection to the company bank. The system never moves money." />
        <Card className="p-6">
          <div className="flex items-start gap-3.5">
            <span className="rounded-xl bg-[#E8B34D]/12 p-2.5 text-[#E8B34D] ring-1 ring-inset ring-[#E8B34D]/30"><Icon name="bank" size={19} /></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[15.5px] font-semibold text-[#F4F7FA]">Not connected — no bank figures are shown</h2>
              <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-[#B6C0CC]">
                This console never displays invented or sample bank data. Balances, transactions and reconciliation
                appear only after a real read-only Revolut Business API key is configured by management and the
                first sync completes. Payroll continues to work without the bank connection — funding checks and
                reconciliation simply stay unavailable until then.
              </p>
              <div className="mt-4 grid gap-2.5 text-[12.5px] leading-relaxed text-[#B6C0CC] sm:grid-cols-2">
                <div className="flex gap-2"><Icon name="check" size={14} className="mt-0.5 shrink-0 text-[#39C993]" />Revolut plan Grow or higher, admin enables API access</div>
                <div className="flex gap-2"><Icon name="check" size={14} className="mt-0.5 shrink-0 text-[#39C993]" />Read-only key: Accounts / Transactions / Counterparties — Read; everything else None</div>
                <div className="flex gap-2"><Icon name="check" size={14} className="mt-0.5 shrink-0 text-[#39C993]" />Fresh Ed25519 signing pair for production; key + private key stored only as server secrets</div>
                <div className="flex gap-2"><Icon name="check" size={14} className="mt-0.5 shrink-0 text-[#39C993]" />Webhook registered for transaction events; first sync verified against the Revolut app</div>
              </div>
              <p className="mt-4 text-[12px] text-[#7E8997]">Full step-by-step: Settings → “Bank connection — Revolut Business (go-live)”.</p>
            </div>
          </div>
        </Card>
      </div>
    );
  }
  const applyView = (v: ViewDef) => { setViewId(v.id); setFilters({ ...v.filters }); setPage(0); setSelection(new Set()); };
  const patchFilters = (patch: Partial<LedgerFilters>) => { setFilters((f) => ({ ...f, ...patch })); setViewId("custom"); setPage(0); };

  const refresh = () => {
    setLoading(true);
    store.refreshBankSync();
    setTimeout(() => { setLoading(false); if (!store.production) toast.show("Bank sync refreshed — balances and the ledger are up to date."); }, 650);
  };

  const exportCsv = (rows: LedgerRow[], name: string) => {
    const totals = ledgerTotals(rows);
    downloadTextFile(name, ledgerToCsv(rows, totals), "text/csv;charset=utf-8");
    logAudit("BANK_EXPORT", `Bank ledger exported to CSV (${rows.length} rows, ${name}) by ${user?.name}.`);
    toast.show(`Exported ${rows.length} rows — totals in the file match the on-screen view to the cent.`);
  };

  const selectedTx = bank.transactions.find((t) => t.id === selectedTxId) ?? null;
  const details = detailsAccountId ? bank.details[detailsAccountId] : null;
  const detailsAccount = bank.accounts.find((a) => a.id === detailsAccountId);

  const activeChips: { label: string; clear: () => void }[] = [];
  if (filters.search) activeChips.push({ label: `Search “${filters.search}”`, clear: () => patchFilters({ search: "" }) });
  if (filters.accountId) activeChips.push({ label: `Account: ${bank.accounts.find((a) => a.id === filters.accountId)?.name}`, clear: () => patchFilters({ accountId: undefined }) });
  if (filters.category) activeChips.push({ label: `Category: ${filters.category}`, clear: () => patchFilters({ category: undefined }) });
  if (filters.states?.length) activeChips.push({ label: `State: ${filters.states.map((s) => TX_STATE_LABEL[s]).join(", ")}`, clear: () => patchFilters({ states: undefined }) });
  if (filters.types?.length) activeChips.push({ label: `Type: ${filters.types.map((s) => TX_TYPE_LABEL[s]).join(", ")}`, clear: () => patchFilters({ types: undefined }) });
  if (filters.from || filters.to) activeChips.push({ label: `Dates: ${filters.from ?? "…"} → ${filters.to ?? "…"}`, clear: () => patchFilters({ from: undefined, to: undefined }) });
  if (filters.direction) activeChips.push({ label: filters.direction === "in" ? "Money in" : "Money out", clear: () => patchFilters({ direction: undefined }) });

  return (
    <div>
      <PageHeader title="Bank — Revolut Business"
        sub="The full account picture: balances, bank details, every transaction, and payroll reconciliation — read-only. The system never moves money."
        action={
          <div className="flex items-center gap-2">
            <div className="relative">
              {!store.production && <GhostButton onClick={() => setMenuOpen((o) => !o)}><Icon name="sliders" size={15} /> Demo states</GhostButton>}
              {menuOpen && (
                <div className="absolute right-0 top-[calc(100%+6px)] z-40 w-64 rounded-xl bg-[#121B25] py-1.5 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.8)] ring-1 ring-[#BED2E6]/15">
                  <p className="px-3.5 py-2 text-[11px] leading-relaxed text-[#7E8997]">Demo tooling — preview the designed connection states. Every state is labelled in the UI when active.</p>
                  {([
                    ["connected", "Connected (normal)"],
                    ["stale", "Simulate: sync stale"],
                    ["auth-expired", "Simulate: authorisation expired"],
                  ] as const).map(([s, label]) => (
                    <button key={s} onClick={() => { store.setBankConnectionStatus(s); setMenuOpen(false); }}
                      className="flex w-full px-3.5 py-2 text-left text-[13px] text-[#B6C0CC] transition hover:bg-[#16212D] hover:text-[#F4F7FA]">{label}</button>
                  ))}
                </div>
              )}
            </div>
            <PrimaryButton onClick={refresh}><Icon name="refresh" size={15} /> Refresh sync</PrimaryButton>
          </div>
        } />

      {/* Connection header */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <Pill tone={conn.status === "connected" ? "green" : conn.status === "auth-expired" ? "red" : "amber"}>
          <span className={`h-1.5 w-1.5 rounded-full ${conn.status === "connected" ? "bg-[#39C993]" : conn.status === "auth-expired" ? "bg-[#FF667C]" : "bg-[#E8B34D]"}`} />
          {conn.status === "connected" ? (store.production ? `Connected — Revolut (${conn.environment})` : "Connected — demo dataset") : conn.status === "auth-expired" ? "Authorisation expired" : "Sync may be stale"}
        </Pill>
        <span className="text-[12.5px] text-[#7E8997]">
          Source: {conn.sourceLabel} · Last synced {timeAgo(conn.lastSyncAt)} ({fmtDateTime(conn.lastSyncAt)}) · Read-only key — the dashboard can never initiate payments.
        </span>
      </div>

      {conn.status === "auth-expired" && (
        <div className="mb-4 flex items-start gap-3 rounded-2xl bg-[#FF667C]/10 px-5 py-4 text-[13.5px] leading-relaxed text-[#FF667C] ring-1 ring-[#FF667C]/25" role="alert">
          <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
          <span>
            <b>Bank authorisation expired — showing data as of {fmtDateTime(conn.lastSyncAt)}.</b> No new transactions can be fetched.
            An admin with the Manage API permission must open the Revolut API Console, check the <b>valida-dashboard</b> API key
            (expiry / IP allowlist), and re-issue it if needed. Balances below are the last known values, not live ones.
          </span>
        </div>
      )}
      {conn.status === "stale" && (
        <div className="mb-4 flex items-start gap-3 rounded-2xl bg-[#E8B34D]/10 px-5 py-4 text-[13.5px] leading-relaxed text-[#E8B34D] ring-1 ring-[#E8B34D]/25" role="alert">
          <Icon name="clock" size={18} className="mt-0.5 shrink-0" />
          <span><b>Sync may be stale.</b> Webhook delivery can lag; figures are as of {fmtDateTime(conn.lastSyncAt)}. Use <b>Refresh sync</b> to pull the latest transactions before acting on a balance.</span>
        </div>
      )}

      {/* B — total position strip */}
      {loading ? (
        <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[104px]" />)}</div>
      ) : (
        <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Total position", value: eur(totalPosition), sub: `Across ${bank.accounts.length} accounts · converted at indicative demo rates (GBP 1.17 · USD 0.92) · as of ${timeAgo(conn.lastSyncAt)}` },
            { label: "Money in — December", value: eur(dec.inflow), sub: `EUR-converted · November was ${eur(nov.inflow)} (${dec.inflow >= nov.inflow ? "+" : "−"}${eur(Math.abs(dec.inflow - nov.inflow))})` },
            { label: "Money out — December", value: eur(dec.outflow), sub: `EUR-converted · November was ${eur(nov.outflow)} (${dec.outflow >= nov.outflow ? "+" : "−"}${eur(Math.abs(dec.outflow - nov.outflow))})` },
            { label: "Net flow — December", value: eur(dec.inflow - dec.outflow), sub: "Completed transactions only · pending money is never merged into these figures" },
          ].map((s) => (
            <Card key={s.label} className="relative overflow-hidden p-5">
              <div className="absolute inset-x-0 top-0 h-[3px] opacity-90" style={{ background: "linear-gradient(90deg, #087EF7, #66B3FF)" }} />
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7E8997]">{s.label}</div>
              <div className="mt-2 font-display text-[24px] font-semibold leading-none tabular-nums text-[#F4F7FA]">{s.value}</div>
              <div className="mt-2.5 text-[12px] leading-relaxed text-[#B6C0CC]">{s.sub}</div>
            </Card>
          ))}
        </div>
      )}

      {/* C — account cards */}
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {bank.accounts.map((a) => {
          const d = bank.details[a.id];
          return (
            <Card key={a.id} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#B6C0CC]">{a.name}</span>
                <Pill tone="slate">{a.currency}</Pill>
              </div>
              <div className="mt-2 font-display text-[22px] font-semibold tabular-nums text-[#F4F7FA]">{money(a.balance, a.currency)}</div>
              <div className="mt-1 truncate font-mono text-[11.5px] text-[#7E8997]">
                {d.iban ? `IBAN ····${d.iban.replace(/\s/g, "").slice(-4)}` : d.sortCode ? `Sort code ${d.sortCode} · ····${(d.accountNo ?? "").slice(-4)}` : `Routing ${d.routingNumber} · ····${(d.accountNo ?? "").slice(-4)}`}
              </div>
              {a.pendingTotal !== 0 && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#E8B34D]">
                  <Icon name="clock" size={12} /> Pending: {money(a.pendingTotal, a.currency)} — not in the balance
                </div>
              )}
              <div className="mt-3.5 flex gap-2">
                <button onClick={() => setDetailsAccountId(a.id)} className="rounded-lg bg-[#0E151D] px-3 py-1.5 text-[12px] font-semibold text-[#F4F7FA] ring-1 ring-[#BED2E6]/15 transition hover:bg-[#16212D]">Details</button>
                <button onClick={() => patchFilters({ accountId: filters.accountId === a.id ? undefined : a.id })}
                  className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold ring-1 transition ${filters.accountId === a.id ? "bg-[#087EF7]/20 text-[#F4F7FA] ring-[#087EF7]/40" : "bg-[#0E151D] text-[#F4F7FA] ring-[#BED2E6]/15 hover:bg-[#16212D]"}`}>
                  {filters.accountId === a.id ? "Showing in ledger ✓" : "View ledger"}
                </button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* D — cashflow chart, bound to the ledger filters */}
      <Card className="mb-4 p-5">
        <div className="mb-1 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
          <h2 className="font-display text-[15px] font-semibold text-[#F4F7FA]">Cashflow — {chartCurrency}</h2>
          <span className="min-w-0 text-[12px] text-[#7E8997]">Recomputes from the ledger filters below — chart, totals and table are one dataset.</span>
          <span className="text-[12.5px] text-[#B6C0CC] sm:ml-auto">In <b className="tabular-nums text-[#F4F7FA]">{money(chartTotals.moneyIn, chartCurrency)}</b> · Out <b className="tabular-nums text-[#F4F7FA]">{money(chartTotals.moneyOut, chartCurrency)}</b></span>
        </div>
        {loading ? <Skeleton className="h-[150px]" /> : buckets.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-[#7E8997]">No completed transactions in this view — nothing to chart.</p>
        ) : (
          <>
            <div className="mt-3 flex h-[150px] items-end gap-1" role="img"
              aria-label={`Cashflow in ${chartCurrency}: money in ${money(chartTotals.moneyIn, chartCurrency)}, money out ${money(chartTotals.moneyOut, chartCurrency)} over ${buckets.length} ${spanDays > 45 ? "weeks" : "days"}.`}>
              {buckets.map((b) => (
                <div key={b.key} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-[3px]" title={`${b.label}: in ${money(b.moneyIn, chartCurrency)} · out ${money(b.moneyOut, chartCurrency)} · net ${money(b.net, chartCurrency)}`}>
                  <div className="w-full max-w-8 rounded-t-sm bg-[#087EF7] transition group-hover:brightness-125" style={{ height: `${b.moneyIn > 0 ? Math.max(3, (b.moneyIn / maxBucket) * 112) : 0}px` }} />
                  <div className="w-full max-w-8 rounded-b-sm bg-[#BED2E6]/40 transition group-hover:brightness-125" style={{ height: `${b.moneyOut > 0 ? Math.max(2, (b.moneyOut / maxBucket) * 112) : 0}px` }} />
                  <span className="max-w-full truncate text-[9.5px] text-[#7E8997]">{b.label}</span>
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#7E8997]">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[#087EF7]" /> Money in</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[#BED2E6]/40" /> Money out</span>
              <span className="sm:ml-auto">{chartTotals.net >= 0 ? `Net positive in this view: ${money(chartTotals.net, chartCurrency)} more in than out.` : `Net negative in this view: ${money(-chartTotals.net, chartCurrency)} more out than in.`}</span>
            </div>
          </>
        )}
      </Card>

      {/* E — saved views + filters */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Saved views">
        {BUILTIN_VIEWS.map((v) => (
          <button key={v.id} role="tab" aria-selected={viewId === v.id} onClick={() => applyView(v)}
            className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ring-1 ring-inset transition ${viewId === v.id ? "bg-[#087EF7]/20 text-[#F4F7FA] ring-[#087EF7]/40" : "bg-[#0E151D] text-[#B6C0CC] ring-[#BED2E6]/15 hover:text-[#F4F7FA]"}`}>{v.name}</button>
        ))}
        {store.bankViews.map((v) => (
          <span key={v.id} className={`inline-flex items-center gap-1 rounded-full py-1.5 pl-3 pr-1.5 text-[12px] font-semibold ring-1 ring-inset ${viewId === v.id ? "bg-[#087EF7]/20 text-[#F4F7FA] ring-[#087EF7]/40" : "bg-[#0E151D] text-[#B6C0CC] ring-[#BED2E6]/15"}`}>
            <button role="tab" aria-selected={viewId === v.id} onClick={() => applyView(v)}>{v.name}</button>
            <button onClick={() => store.deleteBankView(v.id)} aria-label={`Delete view ${v.name}`} className="rounded-full p-0.5 hover:bg-[#BED2E6]/15"><Icon name="x" size={11} /></button>
          </span>
        ))}
        {showSave ? (
          <span className="inline-flex items-center gap-1.5">
            <input value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="View name…" className="h-8 w-36 rounded-full bg-[#0E151D] px-3 text-[12px] ring-1 ring-[#BED2E6]/20 focus:outline-none focus:ring-2 focus:ring-[#087EF7]" aria-label="Saved view name" />
            <button onClick={() => { if (saveName.trim()) { store.saveBankView(saveName.trim(), filters); setSaveName(""); setShowSave(false); toast.show(`Saved view “${saveName.trim()}” created.`); } }}
              className="rounded-full bg-[#087EF7] px-3 py-1.5 text-[12px] font-semibold text-[#F4F7FA]">Save</button>
            <button onClick={() => setShowSave(false)} className="text-[12px] font-semibold text-[#7E8997] hover:text-[#F4F7FA]">Cancel</button>
          </span>
        ) : (
          <button onClick={() => setShowSave(true)} className="rounded-full px-3 py-1.5 text-[12px] font-semibold text-[#66B3FF] ring-1 ring-inset ring-[#087EF7]/30 transition hover:bg-[#087EF7]/10">
            <span className="inline-flex items-center gap-1"><Icon name="plus" size={12} /> Save current view</span>
          </button>
        )}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-[300px]">
          <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7E8997]" />
          <input value={filters.search ?? ""} onChange={(e) => patchFilters({ search: e.target.value })} placeholder="Search counterparty, reference, amount…"
            className={`${INPUT} pl-9`} aria-label="Search transactions" />
        </div>
        <select value={filters.accountId ?? ""} onChange={(e) => patchFilters({ accountId: e.target.value || undefined })} className="rounded-full bg-[#0E151D] px-3 py-2 text-[12px] font-semibold text-[#B6C0CC] ring-1 ring-[#BED2E6]/15" aria-label="Account filter">
          <option value="">All accounts</option>
          {bank.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
        </select>
        <select value={filters.types?.[0] ?? ""} onChange={(e) => patchFilters({ types: e.target.value ? [e.target.value as BankTransaction["type"]] : undefined })} className="rounded-full bg-[#0E151D] px-3 py-2 text-[12px] font-semibold text-[#B6C0CC] ring-1 ring-[#BED2E6]/15" aria-label="Type filter">
          <option value="">All types</option>
          {Object.entries(TX_TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select value={filters.states?.[0] ?? ""} onChange={(e) => patchFilters({ states: e.target.value ? [e.target.value as BankTransaction["state"]] : undefined })} className="rounded-full bg-[#0E151D] px-3 py-2 text-[12px] font-semibold text-[#B6C0CC] ring-1 ring-[#BED2E6]/15" aria-label="State filter">
          <option value="">All states</option>
          {Object.entries(TX_STATE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select value={filters.category ?? ""} onChange={(e) => patchFilters({ category: e.target.value || undefined })} className="rounded-full bg-[#0E151D] px-3 py-2 text-[12px] font-semibold text-[#B6C0CC] ring-1 ring-[#BED2E6]/15" aria-label="Category filter">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="flex gap-1.5" role="group" aria-label="Date presets">
          {([
            ["All time", {}], ["November", { from: "2026-11-01", to: "2026-11-30" }], ["December", { from: "2026-12-01", to: "2026-12-31" }],
          ] as [string, Partial<LedgerFilters>][]).map(([label, p]) => {
            const active = (filters.from ?? "") === (p.from ?? "") && (filters.to ?? "") === (p.to ?? "");
            return (
              <button key={label} onClick={() => patchFilters(p)}
                className={`rounded-full px-3 py-2 text-[12px] font-semibold ring-1 ring-inset transition ${active ? "bg-[#087EF7]/20 text-[#F4F7FA] ring-[#087EF7]/40" : "bg-[#0E151D] text-[#B6C0CC] ring-[#BED2E6]/15 hover:text-[#F4F7FA]"}`}>{label}</button>
            );
          })}
        </div>
        <button onClick={() => exportCsv(filtered, "valida-bank-ledger.csv")} className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-[#0E151D] px-3 py-2 text-[12.5px] font-semibold text-[#F4F7FA] ring-1 ring-[#BED2E6]/15 transition hover:bg-[#16212D]">
          <Icon name="download" size={14} /> Export CSV
        </button>
      </div>

      {activeChips.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[12px]">
          <span className="text-[#7E8997]">{filtered.length} result{filtered.length === 1 ? "" : "s"} ·</span>
          {activeChips.map((c) => (
            <button key={c.label} onClick={c.clear} className="inline-flex items-center gap-1 rounded-full bg-[#16212D] px-2.5 py-1 font-medium text-[#B6C0CC] ring-1 ring-[#BED2E6]/15 transition hover:text-[#F4F7FA]">
              {c.label} <Icon name="x" size={11} />
            </button>
          ))}
          <button onClick={() => { setFilters({}); setViewId("all"); setPage(0); }} className="font-semibold text-[#66B3FF] hover:underline">Clear all</button>
        </div>
      )}

      {/* Bulk bar — appears because something is selected */}
      {selection.size > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2.5 rounded-xl bg-[#121B25] px-4 py-2.5 ring-1 ring-[#087EF7]/30">
          <span className="text-[13px] font-semibold text-[#F4F7FA]">{selection.size} transaction{selection.size > 1 ? "s" : ""} selected</span>
          <select value={bulkCategory} onChange={(e) => setBulkCategory(e.target.value)} className="rounded-lg bg-[#0E151D] px-2.5 py-1.5 text-[12.5px] ring-1 ring-[#BED2E6]/15" aria-label="Bulk category">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button onClick={() => { selection.forEach((txId) => store.setTxCategory(txId, bulkCategory)); toast.show(`${selection.size} transaction(s) categorised as ${bulkCategory}.`); setSelection(new Set()); }}
            className="rounded-lg bg-[#087EF7] px-3 py-1.5 text-[12.5px] font-semibold text-[#F4F7FA]">Assign category</button>
          <button onClick={() => { const sel = allRows.filter((r) => selection.has(r.tx.id)); exportCsv(sel, "valida-bank-selection.csv"); }}
            className="rounded-lg bg-[#0E151D] px-3 py-1.5 text-[12.5px] font-semibold text-[#F4F7FA] ring-1 ring-[#BED2E6]/15">Export selection</button>
          <button onClick={() => setSelection(new Set())} className="text-[12.5px] font-semibold text-[#7E8997] hover:text-[#F4F7FA]">Clear</button>
        </div>
      )}

      {/* The ledger */}
      <Card className="overflow-hidden">
        <div className="nice-scroll overflow-x-auto">
          <table className="w-full min-w-[960px] text-left">
            <thead className="sticky top-0 z-10 bg-[#16212D]">
              <tr className="border-b border-[#BED2E6]/10">
                <th className={`${TH} w-10`}><span className="sr-only">Select</span></th>
                <th className={TH}>Date ↓</th>
                <th className={TH}>Counterparty / description</th>
                <th className={TH}>Category</th>
                <th className={TH}>Account</th>
                <th className={TH}>State</th>
                <th className={THR}>Money out</th>
                <th className={THR}>Money in</th>
                <th className={THR}>Balance</th>
                <th className={TH}><span className="sr-only">Reconciled</span></th>
              </tr>
            </thead>
            <tbody>
              {loading && [0, 1, 2, 3, 4, 5].map((i) => (
                <tr key={i} className="border-t border-[#BED2E6]/8"><td colSpan={10} className="px-3 py-2"><Skeleton className="h-8 w-full" /></td></tr>
              ))}
              {!loading && pageRows.map((r) => {
                const checked = selection.has(r.tx.id);
                return (
                  <tr key={r.leg.legId} onClick={() => setSelectedTxId(r.tx.id)}
                    className={`${ROW} cursor-pointer ${r.tx.state === "pending" ? "opacity-75" : ""} ${selectedTxId === r.tx.id ? "bg-[#087EF7]/8" : ""}`}>
                    <td className={TD} onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={checked} aria-label={`Select ${r.tx.id}`}
                        onChange={() => setSelection((s) => { const n = new Set(s); if (n.has(r.tx.id)) n.delete(r.tx.id); else n.add(r.tx.id); return n; })}
                        className="h-4 w-4 accent-[#087EF7]" />
                    </td>
                    <td className={`${TD} whitespace-nowrap`}>{fmtDate(r.tx.createdAt.slice(0, 10))}</td>
                    <td className={TD}>
                      <span className="block max-w-[250px] truncate text-[13px] font-semibold text-[#F4F7FA]">{r.counterpartyName}</span>
                      <span className="block max-w-[250px] truncate text-[11.5px] text-[#7E8997]">{r.leg.description} · {TX_TYPE_LABEL[r.tx.type]}</span>
                    </td>
                    <td className={TD} onClick={(e) => e.stopPropagation()}>
                      <select value={r.tx.category} onChange={(e) => { store.setTxCategory(r.tx.id, e.target.value); toast.show(`${r.tx.id} categorised as ${e.target.value}.`); }}
                        className="max-w-[130px] rounded-md bg-transparent px-1 py-1 text-[12px] text-[#B6C0CC] ring-1 ring-transparent transition hover:ring-[#BED2E6]/20 focus:outline-none focus:ring-2 focus:ring-[#087EF7]" aria-label={`Category for ${r.tx.id}`}>
                        {CATEGORIES.map((c) => <option key={c} value={c} className="bg-[#121B25]">{c}</option>)}
                      </select>
                    </td>
                    <td className={`${TD} whitespace-nowrap`}>{bank.accounts.find((a) => a.id === r.accountId)?.name}</td>
                    <td className={TD}>
                      <Pill tone={STATE_TONE[r.tx.state]}>{r.tx.state === "pending" ? <Icon name="clock" size={11} /> : r.tx.state === "completed" ? <Icon name="check" size={11} /> : r.tx.state === "created" ? <Icon name="calendar" size={11} /> : <Icon name="alert" size={11} />}{TX_STATE_LABEL[r.tx.state]}</Pill>
                    </td>
                    <td className={TDR}>{r.leg.amount < 0 ? money(-r.leg.amount, r.currency) : "—"}</td>
                    <td className={TDR}>{r.leg.amount > 0 ? money(r.leg.amount, r.currency) : "—"}</td>
                    <td className={TDR}>{r.leg.balanceAfter !== undefined ? money(r.leg.balanceAfter, r.currency) : "—"}</td>
                    <td className={TD}>{reconIds.has(r.tx.id) && <span title="Reconciled to a payroll payment" className="inline-flex text-[#39C993]"><Icon name="link" size={14} /></span>}</td>
                  </tr>
                );
              })}
              {!loading && pageRows.length === 0 && (
                <tr><td colSpan={10}>
                  <EmptyState icon="bank" title="No transactions match these filters"
                    body="The bank returned nothing for this combination. Clear the filters to see the full ledger again — the chart and totals above follow the same filters."
                    action={<button onClick={() => { setFilters({}); setViewId("all"); setPage(0); }} className="rounded-lg bg-[#087EF7] px-3.5 py-2 text-[12.5px] font-semibold text-[#F4F7FA]">Clear filters</button>} />
                </td></tr>
              )}
            </tbody>
            {!loading && filtered.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-[#BED2E6]/15 bg-[#16212D]">
                  <td colSpan={6} className="px-3 py-3 text-[12px] font-semibold text-[#B6C0CC]">
                    View totals — {filtered.length} rows
                    {totalsByCurrency.map(({ currency, totals }) => (
                      <span key={currency} className="ml-3 font-normal text-[#7E8997]">{currency}: {totals.count} tx</span>
                    ))}
                  </td>
                  {totalsByCurrency.length === 1 ? (
                    <>
                      <td className={TDR}>{money(totalsByCurrency[0].totals.moneyOut, totalsByCurrency[0].currency)}</td>
                      <td className={TDR}>{money(totalsByCurrency[0].totals.moneyIn, totalsByCurrency[0].currency)}</td>
                      <td className={TDR}>Net {money(totalsByCurrency[0].totals.net, totalsByCurrency[0].currency)}</td>
                    </>
                  ) : (
                    <td colSpan={3} className="px-3 py-3 text-right text-[12px] leading-relaxed text-[#B6C0CC]">
                      {totalsByCurrency.map(({ currency, totals }) => (
                        <span key={currency} className="ml-3 inline-block">{currency} net <b className="tabular-nums text-[#F4F7FA]">{money(totals.net, currency)}</b></span>
                      ))}
                    </td>
                  )}
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-[#BED2E6]/8 bg-[#16212D]/60 px-4 py-2.5 text-[12px] text-[#7E8997]">
          <span className="flex-1">Statements live here — export the current view as CSV; it reconciles to the cent with the totals above. (Production adds per-account PDF statements.)</span>
          <span>{filtered.length === 0 ? 0 : page * PAGE_SIZE + 1}–{Math.min(filtered.length, (page + 1) * PAGE_SIZE)} of {filtered.length}</span>
          <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="rounded-md p-1 hover:bg-[#BED2E6]/10 disabled:opacity-30" aria-label="Previous page"><Icon name="chevL" size={14} /></button>
          <button disabled={(page + 1) * PAGE_SIZE >= filtered.length} onClick={() => setPage((p) => p + 1)} className="rounded-md p-1 hover:bg-[#BED2E6]/10 disabled:opacity-30" aria-label="Next page"><Icon name="chevR" size={14} /></button>
        </div>
      </Card>

      {/* G — reconciliation panel */}
      <Card className="mt-4 p-5">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <h2 className="font-display text-[15px] font-semibold text-[#F4F7FA]">Payroll reconciliation</h2>
          <Pill tone="slate">Locked runs vs bank</Pill>
          <span className="ml-auto text-[12.5px] text-[#7E8997]">
            {recon.filter((l) => l.status === "matched").length} matched · {exceptions.length} exception{exceptions.length === 1 ? "" : "s"}
          </span>
        </div>
        <p className="mb-3 text-[12.5px] leading-relaxed text-[#B6C0CC]">
          Every locked run's expected payouts are matched against bank transfers by reference, then by counterparty + amount. Anything that disagrees stays here until it is explained — never silently.
        </p>
        {expected.length === 0 ? (
          <p className="text-[13px] text-[#7E8997]">No locked runs yet — reconciliation starts with the first locked payroll.</p>
        ) : (
          <div className="divide-y divide-[#BED2E6]/8">
            {recon.map((l, i) => {
              if (l.status === "matched") {
                return (
                  <div key={i} className="flex flex-wrap items-center gap-2.5 py-2.5 text-[13px]">
                    <Icon name="check" size={15} className="text-[#39C993]" />
                    <span className="font-semibold text-[#F4F7FA]">{l.expected?.employeeName}</span>
                    <span className="text-[#B6C0CC]">{l.expected?.reference} · {eur(l.expected?.amount ?? 0)} · paid {l.tx ? fmtDate(l.tx.createdAt.slice(0, 10)) : ""}</span>
                    <span className="ml-auto"><Pill tone="green">Matched{l.method === "manual" ? " (manual)" : ""}</Pill></span>
                  </div>
                );
              }
              if (l.status === "amount_mismatch") {
                return (
                  <div key={i} className="flex flex-wrap items-center gap-2.5 py-2.5 text-[13px]">
                    <Icon name="alert" size={15} className="text-[#FF667C]" />
                    <span className="font-semibold text-[#F4F7FA]">{l.expected?.employeeName}</span>
                    <span className="text-[#B6C0CC]">{l.expected?.reference} · expected {eur(l.expected?.amount ?? 0)} — bank paid {eur(l.actualAmount ?? 0)} (difference {eur(Math.abs((l.actualAmount ?? 0) - (l.expected?.amount ?? 0)))})</span>
                    <button onClick={() => l.tx && setSelectedTxId(l.tx.id)} className="ml-auto font-semibold text-[#66B3FF] hover:underline">Inspect payment →</button>
                  </div>
                );
              }
              if (l.status === "missing") {
                return (
                  <div key={i} className="flex flex-wrap items-center gap-2.5 py-2.5 text-[13px]">
                    <Icon name="clock" size={15} className="text-[#E8B34D]" />
                    <span className="font-semibold text-[#F4F7FA]">{l.expected?.employeeName}</span>
                    <span className="text-[#B6C0CC]">{l.expected?.reference} · {eur(l.expected?.amount ?? 0)} · no matching bank payment — due {l.expected ? fmtDate(l.expected.payDate) : ""}</span>
                    <span className="ml-auto"><Pill tone="amber">Missing</Pill></span>
                  </div>
                );
              }
              if (l.status === "failed_payment") {
                return (
                  <div key={i} className="flex flex-wrap items-center gap-2.5 py-2.5 text-[13px]">
                    <Icon name="alert" size={15} className="text-[#FF667C]" />
                    <span className="font-semibold text-[#F4F7FA]">{l.expected?.employeeName ?? l.tx?.reference}</span>
                    <span className="text-[#B6C0CC]">The bank transfer for {l.expected?.reference ?? l.tx?.reference} did not complete — no money moved. Re-issue it manually in Revolut.</span>
                    <span className="ml-auto"><Pill tone="red">Failed</Pill></span>
                  </div>
                );
              }
              return (
                <div key={i} className="flex flex-wrap items-center gap-2.5 py-2.5 text-[13px]">
                  <Icon name="alert" size={15} className="text-[#E8B34D]" />
                  <span className="font-semibold text-[#F4F7FA]">Unmatched bank debit</span>
                  <span className="text-[#B6C0CC]">{l.tx?.reference} · {eur(l.actualAmount ?? 0)} left the Payroll account but matches no expected salary payment.</span>
                  <button onClick={() => l.tx && setSelectedTxId(l.tx.id)} className="ml-auto font-semibold text-[#66B3FF] hover:underline">Inspect payment →</button>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Account details drawer */}
      <Drawer open={!!details} onClose={() => setDetailsAccountId(null)}
        title={detailsAccount ? `${detailsAccount.name} — bank details` : "Bank details"}
        sub={detailsAccount ? `Balance ${money(detailsAccount.balance, detailsAccount.currency)} · for receiving money into this account` : ""}>
        {details && (
          <div>
            <div className="divide-y divide-[#BED2E6]/8">
              {([
                ["Beneficiary", details.beneficiary],
                ...(details.iban ? [["IBAN", details.iban]] : []),
                ...(details.bic ? [["BIC / SWIFT", details.bic]] : []),
                ...(details.sortCode ? [["Sort code", details.sortCode]] : []),
                ...(details.routingNumber ? [["Routing number", details.routingNumber]] : []),
                ...(details.accountNo ? [["Account number", details.accountNo]] : []),
                ["Bank country", details.bankCountry],
                ["Schemes", details.schemes.join(", ")],
                ...(details.estimatedTime ? [["Estimated arrival", details.estimatedTime]] : []),
                ...(details.beneficiaryAddress ? [["Beneficiary address", details.beneficiaryAddress]] : []),
              ] as [string, string][]).map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-[12px] font-medium text-[#7E8997]">{label}</span>
                  <span className="flex items-center gap-1 text-right">
                    <span className="font-mono text-[12.5px] font-medium text-[#F4F7FA]">{value}</span>
                    <CopyButton value={value} label="" toastMessage={`${label} copied.`} />
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-4 rounded-xl bg-[#16212D] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#B6C0CC] ring-1 ring-[#BED2E6]/8">
              These are the account's receiving details from the bank (demo values in this build). Share them with clients who pay Valida — incoming transfers land in this account and appear in the ledger automatically.
            </p>
          </div>
        )}
      </Drawer>

      {/* Transaction detail drawer */}
      <Drawer open={!!selectedTx} onClose={() => setSelectedTxId(null)}
        title={selectedTx ? TX_TYPE_LABEL[selectedTx.type] : ""}
        sub={selectedTx ? `${selectedTx.id} · ${fmtDateTime(selectedTx.createdAt)}` : ""} width={560}>
        {selectedTx && <TxDetail tx={selectedTx} />}
      </Drawer>
    </div>
  );
}

/* --------------------------- transaction detail --------------------------- */

function TxDetail({ tx }: { tx: BankTransaction }) {
  const store = useStore();
  const { bank, runs, employees, setTxCategory, setTxManualMatch } = store;
  const toast = useToast();
  const cpName = (id?: string) => bank.counterparties.find((c) => c.id === id)?.name;
  const cp = tx.legs.find((l) => l.counterpartyId)?.counterpartyId
    ? bank.counterparties.find((c) => c.id === tx.legs.find((l) => l.counterpartyId)?.counterpartyId)
    : undefined;

  const expected = expectedPayments(runs, employees);
  const recon = reconcilePayroll(expected, bank.transactions);
  const myLine = recon.find((l) => l.tx?.id === tx.id);
  const missing = recon.filter((l) => l.status === "missing");

  const timeline: { label: string; at?: string; done: boolean }[] = [
    { label: "Created", at: tx.createdAt, done: true },
    ...(tx.scheduledFor ? [{ label: `Scheduled for ${fmtDateTime(tx.scheduledFor)}`, at: undefined, done: tx.state !== "created" }] : []),
    ...(tx.state === "pending" ? [{ label: "Pending — with the bank", at: tx.updatedAt, done: false }] : []),
    ...(tx.state === "completed" ? [{ label: "Completed", at: tx.completedAt, done: true }] : []),
    ...(tx.state === "declined" || tx.state === "failed" ? [{ label: `${TX_STATE_LABEL[tx.state]}${tx.reasonCode ? ` — ${tx.reasonCode.replace(/_/g, " ")}` : ""}`, at: tx.updatedAt, done: true }] : []),
    ...(tx.state === "reverted" ? [{ label: "Reverted by the bank", at: tx.updatedAt, done: true }] : []),
  ];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Pill tone={STATE_TONE[tx.state]}>{TX_STATE_LABEL[tx.state]}</Pill>
        <Pill tone="slate">{tx.category}</Pill>
        {myLine?.status === "matched" && <Pill tone="green"><Icon name="link" size={11} />Reconciled</Pill>}
        {myLine?.status === "amount_mismatch" && <Pill tone="red"><Icon name="alert" size={11} />Amount mismatch</Pill>}
        {tx.manualMatchRef && <Pill tone="blue">Manual match: {tx.manualMatchRef}</Pill>}
      </div>
      <p className="mb-4 rounded-xl bg-[#16212D] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#B6C0CC] ring-1 ring-[#BED2E6]/8">{TX_STATE_NEXT[tx.state]}</p>

      <div className="space-y-4">
        {tx.legs.map((leg) => {
          const account = bank.accounts.find((a) => a.id === leg.accountId);
          const fxRate = leg.billAmount && leg.amount !== 0
            ? Math.abs(leg.billAmount) / Math.max(0.01, Math.abs(leg.amount) - leg.fee)
            : undefined;
          return (
            <div key={leg.legId} className="rounded-xl bg-[#121B25] p-4 ring-1 ring-[#BED2E6]/8">
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] font-semibold text-[#7E8997]">{account?.name} ({leg.currency})</span>
                <span className={`font-display text-[19px] font-semibold tabular-nums ${leg.amount >= 0 ? "text-[#39C993]" : "text-[#F4F7FA]"}`}>
                  {leg.amount >= 0 ? "+" : "−"}{money(Math.abs(leg.amount), leg.currency)}
                </span>
              </div>
              <div className="mt-2 space-y-1 text-[12.5px]">
                <div className="flex justify-between gap-3"><span className="text-[#7E8997]">Description</span><span className="text-right font-medium text-[#F4F7FA]">{leg.description}</span></div>
                {leg.counterpartyId && <div className="flex justify-between gap-3"><span className="text-[#7E8997]">Counterparty</span><span className="font-medium text-[#F4F7FA]">{cpName(leg.counterpartyId)}</span></div>}
                {leg.fee > 0 && <div className="flex justify-between gap-3"><span className="text-[#7E8997]">Fee (included in the amount)</span><span className="tabular-nums">{money(leg.fee, leg.currency)}</span></div>}
                {leg.billAmount !== undefined && leg.billCurrency && (
                  <>
                    <div className="flex justify-between gap-3"><span className="text-[#7E8997]">Other side</span><span className="tabular-nums font-medium text-[#F4F7FA]">{money(leg.billAmount, leg.billCurrency)}</span></div>
                    {fxRate && <div className="flex justify-between gap-3"><span className="text-[#7E8997]">Rate applied</span><span className="text-right tabular-nums">1 {leg.currency} = {fxRate.toFixed(4)} {leg.billCurrency} · ({money(Math.abs(leg.amount), leg.currency)} − {money(leg.fee, leg.currency)} fee) × rate</span></div>}
                  </>
                )}
                {leg.balanceAfter !== undefined && <div className="flex justify-between gap-3"><span className="text-[#7E8997]">Balance after</span><span className="tabular-nums font-medium text-[#F4F7FA]">{money(leg.balanceAfter, leg.currency)}</span></div>}
              </div>
            </div>
          );
        })}
      </div>

      {cp?.iban && (
        <p className="mt-3 text-[12px] text-[#7E8997]">Counterparty IBAN: <span className="font-mono text-[#B6C0CC]">{cp.iban}</span></p>
      )}
      {tx.reference && (
        <div className="mt-3 flex items-center gap-2 text-[12.5px]">
          <span className="text-[#7E8997]">Reference</span>
          <span className="font-mono text-[#F4F7FA]">{tx.reference}</span>
          <CopyButton value={tx.reference} label="Copy" />
        </div>
      )}

      {/* State timeline */}
      <h3 className="mb-2 mt-5 font-display text-[13.5px] font-semibold text-[#F4F7FA]">Timeline</h3>
      <ol className="space-y-2">
        {timeline.map((s, i) => (
          <li key={i} className="flex items-center gap-2.5 text-[12.5px]">
            <span className={`h-2 w-2 rounded-full ${s.done ? "bg-[#39C993]" : "bg-[#7E8997]"}`} />
            <span className="text-[#B6C0CC]">{s.label}</span>
            {s.at && <span className="ml-auto text-[#7E8997]">{fmtDateTime(s.at)}</span>}
          </li>
        ))}
      </ol>

      {/* Linked payroll payment */}
      {myLine?.expected && (
        <div className="mt-5 rounded-xl bg-[#16212D] px-4 py-3 ring-1 ring-[#BED2E6]/10">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#F4F7FA]"><Icon name="link" size={14} className="text-[#39C993]" /> Linked payroll payment</div>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#B6C0CC]">
            {myLine.expected.employeeName} · {myLine.expected.reference} · expected {eur(myLine.expected.amount)}
            {myLine.status === "amount_mismatch" && <> — bank paid {eur(myLine.actualAmount ?? 0)}: a difference of {eur(Math.abs((myLine.actualAmount ?? 0) - myLine.expected.amount))} to explain with the MD.</>}
            {myLine.method && <> · matched by {myLine.method === "reference" ? "payment reference" : myLine.method === "manual" ? "manual match" : "counterparty + amount"}</>}
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="mt-5 space-y-3 border-t border-[#BED2E6]/10 pt-4">
        <Field label="Category">
          <select value={tx.category} onChange={(e) => { setTxCategory(tx.id, e.target.value); toast.show(`${tx.id} categorised as ${e.target.value}.`); }} className={SELECT}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        {tx.manualMatchRef ? (
          <button onClick={() => { setTxManualMatch(tx.id, undefined); toast.show(`Manual match on ${tx.id} removed.`); }}
            className="w-full rounded-xl bg-[#0E151D] py-2.5 text-[13px] font-semibold text-[#F4F7FA] ring-1 ring-[#BED2E6]/15 transition hover:bg-[#16212D]">
            Remove manual match ({tx.manualMatchRef})
          </button>
        ) : !myLine && missing.length > 0 && tx.type === "transfer" && tx.legs.some((l) => l.amount < 0) ? (
          <Field label="Reconcile manually — match to a missing expected payment">
            <select defaultValue="" onChange={(e) => { if (e.target.value) { setTxManualMatch(tx.id, e.target.value); toast.show(`${tx.id} matched to ${e.target.value}.`); } }} className={SELECT}>
              <option value="">Choose an expected payment…</option>
              {missing.map((l) => (
                <option key={l.expected?.reference} value={l.expected?.reference}>
                  {l.expected?.reference} — {l.expected?.employeeName} · {eur(l.expected?.amount ?? 0)}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <p className="text-[11.5px] leading-relaxed text-[#7E8997]">
          Category changes and manual matches are written to the audit log. Transaction {tx.id} · synced from {bank.connection.sourceLabel}.
        </p>
      </div>
    </div>
  );
}
