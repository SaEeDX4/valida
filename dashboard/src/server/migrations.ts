/**
 * Migrations runner (PRODUCTION-SPEC §3 indexes). Each migration is
 * idempotent and recorded in the `migrations` collection.
 */

import type { Db } from "mongodb";
import { getDb } from "./db";

interface Migration {
  id: string;
  up: (db: Db) => Promise<void>;
}

const MIGRATIONS: Migration[] = [
  {
    id: "001_indexes",
    up: async (db) => {
      await db.collection("users").createIndex({ email: 1 }, { unique: true });
      await db.collection("users").createIndex({ employeeId: 1 }, { sparse: true });
      await db.collection("invites").createIndex({ tokenHash: 1 });
      await db.collection("invites").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 7 * 24 * 3600 });
      await db.collection("sessions").createIndex({ tokenHash: 1 }, { unique: true });
      await db.collection("sessions").createIndex({ userId: 1, revokedAt: 1 });
      await db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 30 * 24 * 3600 });
      await db.collection("login_attempts").createIndex({ email: 1, at: -1 });
      await db.collection("login_attempts").createIndex({ ip: 1, at: -1 });
      await db.collection("login_attempts").createIndex({ at: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });
      await db.collection("employees").createIndex({ status: 1, lastName: 1 });
      await db.collection("employees").createIndex({ email: 1 }, { sparse: true });
      await db.collection("payroll_runs").createIndex({ "period": 1 });
      await db.collection("payroll_runs").createIndex({ status: 1 });
      await db.collection("payroll_lines").createIndex({ runId: 1, employeeId: 1 }, { unique: true });
      await db.collection("payroll_lines").createIndex({ employeeId: 1 });
      await db.collection("payslips").createIndex({ employeeId: 1, period: -1 });
      await db.collection("payslips").createIndex({ runId: 1 });
      await db.collection("filings").createIndex({ runId: 1, kind: 1 }, { unique: true });
      await db.collection("filings").createIndex({ status: 1 });
      await db.collection("leave_requests").createIndex({ employeeId: 1 });
      await db.collection("leave_requests").createIndex({ status: 1 });
      await db.collection("audit_log").createIndex({ seq: -1 }, { unique: true });
      await db.collection("audit_log").createIndex({ action: 1, at: -1 });
      await db.collection("audit_log").createIndex({ actorUserId: 1, at: -1 });
      await db.collection("bank_accounts").createIndex({ currency: 1 });
      await db.collection("bank_transactions").createIndex({ createdAt: -1 });
      await db.collection("bank_transactions").createIndex({ state: 1, createdAt: -1 });
      await db.collection("bank_transactions").createIndex({ requestId: 1 }, { sparse: true });
      await db.collection("bank_transactions").createIndex({ reference: 1 }, { sparse: true });
      await db.collection("bank_transaction_legs").createIndex({ accountId: 1, transactionId: 1 });
      await db.collection("bank_transaction_legs").createIndex({ counterpartyId: 1 }, { sparse: true });
      await db.collection("bank_webhook_events").createIndex(
        { webhookId: 1, eventType: 1, revolutObjectId: 1, payloadHash: 1 },
        { unique: true },
      );
      await db.collection("employee_counterparty_map").createIndex({ employeeId: 1 }, { unique: true });
      await db.collection("reconciliation_matches").createIndex({ status: 1 });
      await db.collection("notifications").createIndex({ userId: 1, readAt: 1, createdAt: -1 });
      await db.collection("tax_rule_sets").createIndex({ status: 1 });
    },
  },
];

export async function runMigrations(db?: Db): Promise<string[]> {
  const database = db ?? (await getDb());
  const applied: string[] = [];
  for (const m of MIGRATIONS) {
    const done = await database.collection("migrations").findOne({ _id: m.id as never });
    if (done) continue;
    await m.up(database);
    await database.collection("migrations").insertOne({ _id: m.id as never, appliedAt: new Date() });
    applied.push(m.id);
  }
  return applied;
}
