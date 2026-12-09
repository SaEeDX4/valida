/**
 * Bank cache repository (PRODUCTION-SPEC §3.3/§7.6). Revolut is the bank
 * of record; these collections are its mirror. The UI consumes the same
 * BankSnapshot shape as the demo adapter — assembled here from the cache.
 * Until a real sync exists the connection is `not_connected` and the
 * snapshot carries NO figures.
 */

import type { Db } from "mongodb";
import { getDb } from "../db";
import { dec, num } from "../money";
import { decryptField, encryptField } from "../fieldcrypto";
import { appendAudit } from "../audit";
import { HttpError, requireCapability, type Principal } from "../auth/guard";
import type { BankAccount, BankConnection, BankCounterparty, BankDetails, BankSnapshot, BankTransaction, BankLeg } from "@/lib/bank/types";
import { reconcilePayroll, type ExpectedPayment } from "@/lib/bank/logic";

export type ConnectionStatus = "not_connected" | "connected" | "stale" | "auth_expired" | "error" | "revoked";

export interface ConnectionDoc {
  _id: string;
  provider: "revolut";
  environment: "sandbox" | "production";
  keyName: string | null;
  keyExpiresAt: Date | null;
  status: ConnectionStatus;
  lastSyncAt: Date | null;
  lastWebhookAt: Date | null;
  lastError: { at: Date; code: string; message: string } | null;
  syncCheckpoint: { transactionsTo: Date | null };
}

const STATUS_TO_CLIENT: Record<ConnectionStatus, BankConnection["status"]> = {
  not_connected: "not-connected",
  connected: "connected",
  stale: "stale",
  auth_expired: "auth-expired",
  error: "error",
  revoked: "auth-expired",
};

export async function getConnectionDoc(db?: Db): Promise<ConnectionDoc> {
  const database = db ?? (await getDb());
  const doc = (await database.collection("bank_connections").findOne({ _id: "main" as never })) as unknown as ConnectionDoc | null;
  if (doc) return doc;
  return {
    _id: "main", provider: "revolut", environment: "production", keyName: null, keyExpiresAt: null,
    status: "not_connected", lastSyncAt: null, lastWebhookAt: null, lastError: null,
    syncCheckpoint: { transactionsTo: null },
  };
}

export async function setConnection(db: Db, patch: Partial<ConnectionDoc>): Promise<void> {
  await db.collection("bank_connections").updateOne({ _id: "main" as never }, { $set: patch }, { upsert: true });
}

function emptySnapshot(conn: ConnectionDoc): BankSnapshot {
  return {
    connection: {
      provider: "revolut",
      environment: conn.environment,
      status: STATUS_TO_CLIENT[conn.status],
      lastSyncAt: conn.lastSyncAt?.toISOString() ?? new Date(0).toISOString(),
      sourceLabel: conn.status === "not_connected" ? "Not connected" : "Revolut Business API",
    },
    accounts: [],
    details: {},
    transactions: [],
    counterparties: [],
  };
}

export async function getBankSnapshot(db?: Db): Promise<BankSnapshot> {
  const database = db ?? (await getDb());
  const conn = await getConnectionDoc(database);
  if (conn.status === "not_connected") return emptySnapshot(conn);
  const accountDocs = await database.collection("bank_accounts").find({}).toArray();
  const accounts: BankAccount[] = accountDocs.map((a) => ({
    id: a._id as unknown as string,
    name: a.name as string,
    currency: a.currency as string,
    balance: num(a.balance as never),
    openingBalance: num(a.openingBalance as never),
    state: (a.state as string) === "closed" ? "closed" : "active",
    pendingTotal: num(a.pendingTotal as never),
  }));
  const details: Record<string, BankDetails> = {};
  for (const a of accountDocs) {
    if (a.detailsEnc) {
      const d = JSON.parse(decryptField(a.detailsEnc as string)) as BankDetails;
      details[a._id as unknown as string] = d;
    }
  }
  const txDocs = await database.collection("bank_transactions").find({}).sort({ createdAt: -1 }).toArray();
  const transactions: BankTransaction[] = txDocs.map((t) => ({
    id: t._id as unknown as string,
    type: t.type as BankTransaction["type"],
    requestId: (t.requestId as string) ?? undefined,
    state: t.state as BankTransaction["state"],
    reasonCode: (t.reasonCode as string) ?? undefined,
    reference: (t.reference as string) ?? undefined,
    createdAt: t.createdAt as string,
    updatedAt: t.updatedAt as string,
    completedAt: (t.completedAt as string) ?? undefined,
    scheduledFor: (t.scheduledFor as string) ?? undefined,
    relatedTransactionId: (t.relatedTransactionId as string) ?? undefined,
    category: (t.category as string) ?? "Uncategorised",
    manualMatchRef: (t.manualMatchRef as string) ?? undefined,
    legs: ((t.legs as Record<string, unknown>[]) ?? []).map((l) => ({
      legId: l.legId as string,
      accountId: l.accountId as string,
      counterpartyId: (l.counterpartyId as string) ?? undefined,
      counterpartyType: l.counterpartyType as BankLeg["counterpartyType"],
      amount: num(l.amount as never),
      fee: num(l.fee as never),
      currency: l.currency as string,
      billAmount: l.billAmount !== undefined && l.billAmount !== null ? num(l.billAmount as never) : undefined,
      billCurrency: (l.billCurrency as string) ?? undefined,
      description: l.description as string,
      balanceAfter: l.balanceAfter !== undefined && l.balanceAfter !== null ? num(l.balanceAfter as never) : undefined,
    })),
  }));
  const cpDocs = await database.collection("bank_counterparties").find({}).toArray();
  const counterparties: BankCounterparty[] = cpDocs.map((c) => ({
    id: c._id as unknown as string,
    name: c.name as string,
    profileType: (c.profileType as string) === "personal" ? "personal" : "company",
    country: (c.country as string) ?? "",
    state: (c.state as string) === "created" ? "created" : "active",
    iban: c.ibanEnc ? decryptField(c.ibanEnc as string) : undefined,
  }));
  return {
    connection: {
      provider: "revolut",
      environment: conn.environment,
      status: STATUS_TO_CLIENT[conn.status],
      lastSyncAt: conn.lastSyncAt?.toISOString() ?? new Date(0).toISOString(),
      sourceLabel: "Revolut Business API",
    },
    accounts,
    details,
    transactions,
    counterparties,
  };
}

/** Write accounts/transactions/counterparties into the cache (used by the
 *  Revolut sync and by the seed). Money → Decimal128; details → encrypted. */
export async function writeBankCache(db: Db, snapshot: BankSnapshot): Promise<void> {
  for (const a of snapshot.accounts) {
    const details = snapshot.details[a.id];
    await db.collection("bank_accounts").replaceOne(
      { _id: a.id as never },
      {
        _id: a.id, name: a.name, currency: a.currency, balance: dec(a.balance), openingBalance: dec(a.openingBalance),
        state: a.state, pendingTotal: dec(a.pendingTotal),
        detailsEnc: details ? encryptField(JSON.stringify(details)) : null, syncedAt: new Date(),
      },
      { upsert: true },
    );
  }
  for (const t of snapshot.transactions) {
    const doc = {
      _id: t.id, type: t.type, requestId: t.requestId ?? null, state: t.state, reasonCode: t.reasonCode ?? null,
      reference: t.reference ?? null, relatedTransactionId: t.relatedTransactionId ?? null,
      scheduledFor: t.scheduledFor ?? null, createdAt: t.createdAt, updatedAt: t.updatedAt, completedAt: t.completedAt ?? null,
      category: t.category, manualMatchRef: t.manualMatchRef ?? null,
      legs: t.legs.map((l) => ({
        legId: l.legId, accountId: l.accountId, counterpartyId: l.counterpartyId ?? null,
        counterpartyType: l.counterpartyType ?? null, amount: dec(l.amount), fee: dec(l.fee), currency: l.currency,
        billAmount: l.billAmount !== undefined ? dec(l.billAmount) : null, billCurrency: l.billCurrency ?? null,
        description: l.description, balanceAfter: l.balanceAfter !== undefined ? dec(l.balanceAfter) : null,
      })),
      syncedAt: new Date(),
    };
    await db.collection("bank_transactions").replaceOne({ _id: t.id as never }, doc, { upsert: true });
    // Flattened legs mirror (PRODUCTION-SPEC §3.3) — the balance law reads these.
    await db.collection("bank_transaction_legs").deleteMany({ transactionId: t.id });
    if (doc.legs.length) {
      await db.collection<{ _id: string; transactionId: string; state: string; [key: string]: unknown }>("bank_transaction_legs").insertMany(
        doc.legs.map((l) => ({ _id: l.legId, transactionId: t.id, state: t.state, ...l })),
      );
    }
  }
  for (const c of snapshot.counterparties) {
    await db.collection("bank_counterparties").replaceOne(
      { _id: c.id as never },
      { _id: c.id, name: c.name, profileType: c.profileType, country: c.country, state: c.state, ibanEnc: c.iban ? encryptField(c.iban) : null, syncedAt: new Date() },
      { upsert: true },
    );
  }
}

/** Balance law (PRODUCTION-SPEC §3.3 invariant): per account,
 *  opening + Σ completed legs = stated balance, to the cent. */
export async function verifyBalanceLaw(db?: Db): Promise<{ accountId: string; expected: number; actual: number; ok: boolean }[]> {
  const database = db ?? (await getDb());
  const snapshot = await getBankSnapshot(database);
  const out = [];
  for (const a of snapshot.accounts) {
    const legs = await database.collection("bank_transaction_legs").find({ accountId: a.id, state: "completed" }).toArray();
    const sum = legs.reduce((s, l) => s + num(l.amount as never), 0);
    const expected = Math.round((a.openingBalance + sum) * 100) / 100;
    out.push({ accountId: a.id, expected, actual: a.balance, ok: expected === a.balance });
  }
  return out;
}

export async function setTxCategory(p: Principal, txId: string, category: string, db?: Db): Promise<void> {
  requireCapability(p, "bank_manage");
  const database = db ?? (await getDb());
  const tx = await database.collection("bank_transactions").findOne({ _id: txId as never });
  if (!tx) throw new HttpError(404, "Transaction not found.");
  await database.collection("bank_transactions").updateOne({ _id: txId as never }, { $set: { category } });
  await appendAudit(
    { actorUserId: p.userId, actorLabel: p.displayName, action: "BANK_TX_CATEGORISED", entityType: "bank_transaction", entityId: txId, detail: `${txId} category changed ${tx.category} → ${category} by ${p.displayName}.`, ip: p.session.ip },
    database,
  );
}

export async function setTxManualMatch(p: Principal, txId: string, reference: string | undefined, db?: Db): Promise<void> {
  requireCapability(p, "bank_manage");
  const database = db ?? (await getDb());
  const tx = await database.collection("bank_transactions").findOne({ _id: txId as never });
  if (!tx) throw new HttpError(404, "Transaction not found.");
  await database.collection("bank_transactions").updateOne({ _id: txId as never }, { $set: { manualMatchRef: reference ?? null } });
  await appendAudit(
    { actorUserId: p.userId, actorLabel: p.displayName, action: reference ? "BANK_TX_MATCHED" : "BANK_TX_UNMATCHED", entityType: "bank_transaction", entityId: txId, detail: reference ? `${txId} manually matched to payroll payment ${reference} by ${p.displayName}.` : `${txId} manual match removed by ${p.displayName}.`, ip: p.session.ip },
    database,
  );
}

/** Run reconciliation over locked-run expected payments and persist the
 *  match records (PRODUCTION-SPEC §3.3 reconciliation_matches). */
export async function runReconciliation(db: Db, expected: ExpectedPayment[], trigger: string) {
  const snapshot = await getBankSnapshot(db);
  const lines = reconcilePayroll(expected, snapshot.transactions);
  const now = new Date();
  await db.collection("reconciliation_matches").deleteMany({});
  if (lines.length) {
    await db.collection("reconciliation_matches").insertMany(
      lines.map((l) => ({
        reference: l.expected?.reference ?? l.tx?.reference ?? l.tx?.manualMatchRef ?? null,
        employeeId: l.expected?.employeeId ?? null, status: l.status, method: l.method ?? null,
        amountExpected: dec(l.expected?.amount ?? 0), amountActual: l.actualAmount !== undefined ? dec(l.actualAmount) : null,
        transactionId: l.tx?.id ?? null, legId: l.leg?.legId ?? null, matchedAt: now, matchedBy: null, note: null,
      })),
    );
  }
  const runDoc = {
    startedAt: now, finishedAt: new Date(), transactionsSeen: snapshot.transactions.length,
    matchesCreated: lines.filter((l) => l.status === "matched").length,
    exceptionsRaised: lines.filter((l) => l.status !== "matched").length, trigger,
  };
  await db.collection("reconciliation_runs").insertOne(runDoc);
  return lines;
}
