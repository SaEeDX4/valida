/**
 * Bank ledger logic — pure functions over the Revolut-shaped snapshot.
 *
 * The Mercury rule governs everything here: the chart, the totals strip and
 * the table are computed from ONE filtered row set, so they can never
 * disagree. Reconciliation is derived (never stored), so it is always
 * consistent with the current runs and the current ledger; the only stored
 * overrides are a transaction's category and its manual match reference.
 */

import { round2 } from "../payroll/engine";
import type {
  BankAccount,
  BankCounterparty,
  BankLeg,
  BankTransaction,
  BankTxState,
  BankTxType,
} from "./types";

/* --------------------------------- labels --------------------------------- */

export const TX_TYPE_LABEL: Record<BankTxType, string> = {
  transfer: "Transfer",
  card_payment: "Card payment",
  card_refund: "Card refund",
  exchange: "Exchange",
  topup: "Top-up",
  fee: "Fee",
  refund: "Refund",
  tax: "Tax payment",
  atm: "ATM",
  card_credit: "Card credit",
};

export const TX_STATE_LABEL: Record<BankTxState, string> = {
  created: "Scheduled",
  pending: "Pending",
  completed: "Completed",
  declined: "Declined",
  failed: "Failed",
  reverted: "Reverted",
};

/** What happens next — a bare state label is a defect (fintech avoid-list #1). */
export const TX_STATE_NEXT: Record<BankTxState, string> = {
  created: "Scheduled — will be sent on the scheduled date; not yet deducted from the balance.",
  pending: "With the bank — usually completes within one business day; excluded from the available balance.",
  completed: "Completed — final.",
  declined: "Declined by the bank — no money moved. Check the reason and retry from Revolut if still needed.",
  failed: "Failed — no money moved. See the reason code; the payment must be re-issued manually.",
  reverted: "Reverted — the movement was undone by the bank; the balance was restored.",
};

/** Indicative conversion rates to EUR for the total-position figure.
 *  Demo values — in production these come from GET /exchange at sync time,
 *  and the UI labels the total as converted at those rates. */
export const DEMO_FX_TO_EUR: Record<string, number> = { EUR: 1, GBP: 1.17, USD: 0.92 };

export function toEur(amount: number, currency: string): number {
  return round2(amount * (DEMO_FX_TO_EUR[currency] ?? 1));
}

export function totalPositionEur(accounts: BankAccount[]): number {
  return round2(accounts.reduce((a, acc) => a + toEur(acc.balance, acc.currency), 0));
}

/* ------------------------------- ledger rows ------------------------------ */

export interface LedgerRow {
  tx: BankTransaction;
  leg: BankLeg;
  accountId: string;
  currency: string;
  counterpartyName: string;
}

export function buildLedgerRows(
  transactions: BankTransaction[],
  counterparties: BankCounterparty[],
): LedgerRow[] {
  const nameById = new Map(counterparties.map((c) => [c.id, c.name]));
  const rows: LedgerRow[] = [];
  for (const tx of transactions) {
    for (const leg of tx.legs) {
      rows.push({
        tx,
        leg,
        accountId: leg.accountId,
        currency: leg.currency,
        counterpartyName: leg.counterpartyId
          ? nameById.get(leg.counterpartyId) ?? leg.description
          : leg.description,
      });
    }
  }
  // Newest first — the API's own ordering (created_at desc).
  return rows.sort((a, b) => b.tx.createdAt.localeCompare(a.tx.createdAt) || b.leg.legId.localeCompare(a.leg.legId));
}

export interface LedgerFilters {
  search?: string;
  accountId?: string;
  types?: BankTxType[];
  states?: BankTxState[];
  direction?: "in" | "out";
  category?: string;
  from?: string; // ISO date, inclusive
  to?: string; // ISO date, inclusive
  payrollOnly?: boolean;
  unreconciledOnly?: boolean;
}

export function filterLedgerRows(rows: LedgerRow[], f: LedgerFilters, reconciledTxIds?: Set<string>): LedgerRow[] {
  const q = (f.search ?? "").trim().toLowerCase();
  return rows.filter((r) => {
    if (f.accountId && r.accountId !== f.accountId) return false;
    if (f.types?.length && !f.types.includes(r.tx.type)) return false;
    if (f.states?.length && !f.states.includes(r.tx.state)) return false;
    if (f.direction === "in" && r.leg.amount <= 0) return false;
    if (f.direction === "out" && r.leg.amount >= 0) return false;
    if (f.category && r.tx.category !== f.category) return false;
    if (f.payrollOnly && r.tx.category !== "Payroll") return false;
    if (f.unreconciledOnly && reconciledTxIds?.has(r.tx.id)) return false;
    const day = r.tx.createdAt.slice(0, 10);
    if (f.from && day < f.from) return false;
    if (f.to && day > f.to) return false;
    if (q) {
      const hay = `${r.counterpartyName} ${r.leg.description} ${r.tx.reference ?? ""} ${Math.abs(r.leg.amount).toFixed(2)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export interface LedgerTotals {
  moneyIn: number;
  moneyOut: number; // positive number
  net: number;
  count: number;
  pendingIn: number;
  pendingOut: number;
}

/** Totals over the filtered rows. Only completed legs count as moved money;
 *  pending legs are reported separately and never merged silently. */
export function ledgerTotals(rows: LedgerRow[]): LedgerTotals {
  let moneyIn = 0, moneyOut = 0, pendingIn = 0, pendingOut = 0, count = 0;
  const seenTx = new Set<string>();
  for (const r of rows) {
    if (!seenTx.has(r.tx.id)) { seenTx.add(r.tx.id); count++; }
    if (r.tx.state === "completed") {
      if (r.leg.amount > 0) moneyIn = round2(moneyIn + r.leg.amount);
      else moneyOut = round2(moneyOut - r.leg.amount);
    } else if (r.tx.state === "pending") {
      if (r.leg.amount > 0) pendingIn = round2(pendingIn + r.leg.amount);
      else pendingOut = round2(pendingOut - r.leg.amount);
    }
  }
  return { moneyIn, moneyOut, net: round2(moneyIn - moneyOut), count, pendingIn, pendingOut };
}

/* -------------------------------- cashflow -------------------------------- */

export interface CashflowBucket {
  key: string;
  label: string;
  moneyIn: number;
  moneyOut: number;
  net: number;
}

/** Money in/out per day (or per ISO week) over completed rows — the chart
 *  consumes exactly the rows the table shows. */
export function cashflowBuckets(rows: LedgerRow[], granularity: "day" | "week"): CashflowBucket[] {
  const map = new Map<string, CashflowBucket>();
  for (const r of rows) {
    if (r.tx.state !== "completed") continue;
    const day = r.tx.createdAt.slice(0, 10);
    let key = day;
    if (granularity === "week") {
      const d = new Date(day + "T00:00:00.000Z");
      const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
      d.setUTCDate(d.getUTCDate() - dow);
      key = d.toISOString().slice(0, 10);
    }
    const b = map.get(key) ?? {
      key,
      label: new Date(key + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      moneyIn: 0, moneyOut: 0, net: 0,
    };
    if (r.leg.amount > 0) b.moneyIn = round2(b.moneyIn + r.leg.amount);
    else b.moneyOut = round2(b.moneyOut - r.leg.amount);
    b.net = round2(b.moneyIn - b.moneyOut);
    map.set(key, b);
  }
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
}

/* ----------------------------- reconciliation ----------------------------- */

export interface ExpectedPayment {
  runId: string;
  period: string;
  employeeId: string;
  employeeName: string;
  /** Net pay that should have left the bank. */
  amount: number;
  /** PAY-YYYY-MM-EMPxxx — the reference on the payment instruction. */
  reference: string;
  payDate: string; // ISO date the payment was due
}

export type ReconStatus = "matched" | "amount_mismatch" | "missing" | "unmatched_bank" | "failed_payment";

export interface ReconLine {
  status: ReconStatus;
  method?: "reference" | "counterparty_amount" | "manual";
  expected?: ExpectedPayment;
  tx?: BankTransaction;
  leg?: BankLeg;
  /** Actual amount that left the bank (positive), when a transaction exists. */
  actualAmount?: number;
}

function isPayrollCandidate(tx: BankTransaction): boolean {
  return tx.type === "transfer" || tx.type === "tax";
}

function outLeg(tx: BankTransaction): BankLeg | undefined {
  return tx.legs.find((l) => l.amount < 0 && l.currency === "EUR");
}

/**
 * Match expected payroll payments (from locked runs) against bank
 * transactions. Priority: manual override → exact reference → counterparty +
 * exact amount. Failed/declined payroll-referenced transfers surface as
 * failed_payment exceptions; completed payroll-referenced debits nobody
 * expected surface as unmatched_bank.
 */
export function reconcilePayroll(expected: ExpectedPayment[], transactions: BankTransaction[]): ReconLine[] {
  const lines: ReconLine[] = [];
  const consumed = new Set<string>();
  const candidates = transactions.filter(isPayrollCandidate);

  const matchOne = (exp: ExpectedPayment): ReconLine => {
    // Manual override wins.
    const manual = candidates.find((t) => !consumed.has(t.id) && t.manualMatchRef === exp.reference && outLeg(t));
    if (manual) {
      consumed.add(manual.id);
      const leg = outLeg(manual)!;
      const actual = round2(-leg.amount);
      return { status: actual === exp.amount ? "matched" : "amount_mismatch", method: "manual", expected: exp, tx: manual, leg, actualAmount: actual };
    }
    // Exact reference.
    const byRef = candidates.find((t) => !consumed.has(t.id) && t.reference === exp.reference && outLeg(t));
    if (byRef) {
      if (byRef.state === "declined" || byRef.state === "failed" || byRef.state === "reverted") {
        consumed.add(byRef.id);
        return { status: "failed_payment", method: "reference", expected: exp, tx: byRef, leg: outLeg(byRef), actualAmount: 0 };
      }
      if (byRef.state === "completed") {
        consumed.add(byRef.id);
        const leg = outLeg(byRef)!;
        const actual = round2(-leg.amount);
        return { status: actual === exp.amount ? "matched" : "amount_mismatch", method: "reference", expected: exp, tx: byRef, leg, actualAmount: actual };
      }
    }
    // Counterparty + exact amount.
    const byCp = candidates.find(
      (t) => !consumed.has(t.id) && t.state === "completed" && outLeg(t)?.counterpartyId === `CP-${exp.employeeId}` && round2(-outLeg(t)!.amount) === exp.amount,
    );
    if (byCp) {
      consumed.add(byCp.id);
      return { status: "matched", method: "counterparty_amount", expected: exp, tx: byCp, leg: outLeg(byCp), actualAmount: exp.amount };
    }
    return { status: "missing", expected: exp };
  };

  for (const exp of expected) lines.push(matchOne(exp));

  // Bank side: payroll-referenced debits that matched nothing expected.
  for (const tx of candidates) {
    if (consumed.has(tx.id)) continue;
    const leg = outLeg(tx);
    if (!leg) continue;
    if (tx.reference?.startsWith("PAY-") || tx.manualMatchRef) {
      if (tx.state === "completed") {
        lines.push({ status: "unmatched_bank", tx, leg, actualAmount: round2(-leg.amount) });
      } else if (tx.state === "declined" || tx.state === "failed" || tx.state === "reverted") {
        lines.push({ status: "failed_payment", tx, leg, actualAmount: 0 });
      }
    }
  }
  return lines;
}

/** Transaction ids that are reconciled (matched to an expected payment). */
export function reconciledTxIds(lines: ReconLine[]): Set<string> {
  const ids = new Set<string>();
  for (const l of lines) if (l.tx && (l.status === "matched" || l.status === "amount_mismatch")) ids.add(l.tx.id);
  return ids;
}

/* ---------------------------------- CSV ----------------------------------- */

export function ledgerToCsv(rows: LedgerRow[], totals: LedgerTotals): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const head = "Date,Counterparty,Description,Category,Account,State,Money out,Money in,Balance after,Currency,Reference";
  const lines = rows.map((r) => [
    r.tx.createdAt.slice(0, 10),
    esc(r.counterpartyName),
    esc(r.leg.description),
    esc(r.tx.category),
    r.accountId,
    TX_STATE_LABEL[r.tx.state],
    r.leg.amount < 0 ? (-r.leg.amount).toFixed(2) : "",
    r.leg.amount > 0 ? r.leg.amount.toFixed(2) : "",
    r.leg.balanceAfter !== undefined ? r.leg.balanceAfter.toFixed(2) : "",
    r.currency,
    esc(r.tx.reference ?? ""),
  ].join(","));
  lines.push(["TOTAL", "", "", "", "", "", totals.moneyOut.toFixed(2), totals.moneyIn.toFixed(2), "", "", ""].join(","));
  return [head, ...lines].join("\n");
}
