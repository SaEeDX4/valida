/**
 * Revolut → dashboard mapping + sync (PRODUCTION-SPEC §7.4). Maps API
 * payloads onto the BankSnapshot contract, writes the cache, updates the
 * connection state machine honestly (§7.6): 401 → auth_expired (sync stops),
 * other failures → stale/error with lastError recorded.
 */

import type { Db } from "mongodb";
import { appendAudit } from "../audit";
import { getConnectionDoc, setConnection, writeBankCache, getBankSnapshot } from "../repo/bank";
import type { BankAccount, BankCounterparty, BankDetails, BankSnapshot, BankTransaction } from "@/lib/bank/types";
import { RevolutApiError, RevolutClient, type RevolutAccount, type RevolutTransaction } from "./client";

export function mapAccount(a: RevolutAccount): BankAccount {
  return {
    id: a.id,
    name: a.name,
    currency: a.currency,
    balance: a.balance,
    openingBalance: a.balance, // refined by sync: opening = balance − Σ completed legs
    state: a.state === "active" ? "active" : "closed",
    pendingTotal: 0,
  };
}

export function mapTransaction(t: RevolutTransaction): BankTransaction {
  return {
    id: t.id,
    type: t.type as BankTransaction["type"],
    requestId: t.request_id,
    state: t.state as BankTransaction["state"],
    reasonCode: t.reason_code,
    reference: t.reference,
    relatedTransactionId: t.related_transaction_id,
    scheduledFor: t.scheduled_for,
    createdAt: t.created_at,
    updatedAt: t.updated_at,
    completedAt: t.completed_at,
    category: "Uncategorised",
    legs: (t.legs ?? []).map((l) => ({
      legId: l.leg_id,
      accountId: l.account_id,
      counterpartyId: l.counterparty?.id,
      counterpartyType: (l.counterparty?.account_type as "self" | "revolut" | "external") ?? undefined,
      amount: l.amount,
      fee: l.fee ?? 0,
      currency: l.currency,
      billAmount: l.bill_amount,
      billCurrency: l.bill_currency,
      description: l.description ?? "",
      balanceAfter: l.balance,
    })),
  };
}

export interface SyncResult {
  status: string;
  accounts: number;
  transactions: number;
}

/** One incremental sync sweep against the real API. */
export async function syncFromRevolut(db: Db, client: RevolutClient, trigger: string): Promise<SyncResult> {
  const conn = await getConnectionDoc(db);
  try {
    const [accountsRaw, txRaw, cpsRaw] = await Promise.all([
      client.listAccounts(),
      client.listTransactions("count=1000"),
      client.listCounterparties().catch(() => []),
    ]);
    const transactions = txRaw.map(mapTransaction);
    // Preserve dashboard-side metadata (category, manual matches) across syncs.
    const existing = await getBankSnapshot(db);
    const metaById = new Map(existing.transactions.map((t) => [t.id, t]));
    for (const t of transactions) {
      const prev = metaById.get(t.id);
      if (prev) {
        t.category = prev.category;
        t.manualMatchRef = prev.manualMatchRef;
      }
    }
    const accounts = accountsRaw.map(mapAccount);
    // Balance law bookkeeping: opening = stated balance − Σ completed legs;
    // pendingTotal = Σ non-completed legs.
    for (const a of accounts) {
      const legs = transactions.flatMap((t) => t.legs.filter((l) => l.accountId === a.id).map((l) => ({ t, l })));
      const completed = legs.filter(({ t }) => t.state === "completed").reduce((s, { l }) => s + l.amount, 0);
      const pending = legs.filter(({ t }) => t.state !== "completed").reduce((s, { l }) => s + l.amount, 0);
      a.openingBalance = Math.round((a.balance - completed) * 100) / 100;
      a.pendingTotal = Math.round(pending * 100) / 100;
    }
    const details: Record<string, BankDetails> = {};
    for (const a of accountsRaw) {
      try {
        const list = await client.getBankDetails(a.id);
        const d = list[0];
        if (d) {
          details[a.id] = {
            accountId: a.id,
            iban: d.iban,
            bic: d.bic,
            accountNo: d.account_no,
            sortCode: d.sort_code,
            routingNumber: d.routing_number,
            beneficiary: d.beneficiary ?? a.name,
            beneficiaryAddress: d.beneficiary_address,
            bankCountry: d.bank_country ?? "",
            schemes: d.schemes ?? [],
            estimatedTime: d.estimated_time ? `${d.estimated_time.min}–${d.estimated_time.max} ${d.estimated_time.unit}` : undefined,
          };
        }
      } catch {
        /* details are best-effort per account; the sync itself must not fail */
      }
    }
    const counterparties: BankCounterparty[] = cpsRaw.map((c) => ({
      id: c.id,
      name: c.name,
      profileType: c.profile_type === "personal" ? "personal" : "company",
      country: c.country ?? "",
      state: c.state === "created" ? "created" : "active",
      iban: c.accounts?.[0]?.iban,
    }));
    const snapshot: BankSnapshot = {
      connection: {
        provider: "revolut",
        environment: conn.environment,
        status: "connected",
        lastSyncAt: new Date().toISOString(),
        sourceLabel: "Revolut Business API",
      },
      accounts,
      details,
      transactions,
      counterparties,
    };
    await writeBankCache(db, snapshot);
    await setConnection(db, {
      status: "connected",
      lastSyncAt: new Date(),
      lastError: null,
      syncCheckpoint: { transactionsTo: new Date() },
    });
    await appendAudit(
      { actorLabel: "System", action: "BANK_SYNC", entityType: "bank_connection", entityId: "main", detail: `Revolut sync (${trigger}): ${accounts.length} accounts, ${transactions.length} transactions.` },
      db,
    );
    return { status: "connected", accounts: accounts.length, transactions: transactions.length };
  } catch (e) {
    if (e instanceof RevolutApiError && e.status === 401) {
      await setConnection(db, {
        status: "auth_expired",
        lastError: { at: new Date(), code: "401", message: "Revolut rejected the API key (expired, revoked or permissions changed)." },
      });
      await appendAudit(
        { actorLabel: "System", action: "BANK_AUTH_EXPIRED", entityType: "bank_connection", entityId: "main", detail: "Revolut returned 401 — connection degraded to auth_expired; figures frozen at last-good values; sync retries stopped." },
        db,
      );
      return { status: "auth_expired", accounts: 0, transactions: 0 };
    }
    const message = e instanceof Error ? e.message : String(e);
    await setConnection(db, {
      status: conn.lastSyncAt ? "stale" : "error",
      lastError: { at: new Date(), code: "sync_failed", message },
    });
    await appendAudit(
      { actorLabel: "System", action: "BANK_SYNC_FAILED", entityType: "bank_connection", entityId: "main", detail: `Revolut sync (${trigger}) failed: ${message}` },
      db,
    );
    return { status: conn.lastSyncAt ? "stale" : "error", accounts: 0, transactions: 0 };
  }
}
