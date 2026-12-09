/**
 * Seed: loads the current demo dataset into MongoDB (PRODUCTION-SPEC
 * Phase 2 migration fixture for local/staging). Idempotent — wipes the
 * domain collections it owns, then writes. The November run's figures are
 * recomputed by the server engine and its payslips issued through the
 * same code path as a real lock. Bank data is loaded ONLY with
 * `withBank` (an explicit operator choice); otherwise the bank stays
 * honestly not_connected.
 */

import type { Db } from "mongodb";
import { buildSeedState } from "@/lib/store";
import { LT_2026 } from "@/lib/payroll/rules";
import { employeeToDoc, type EmployeeDoc } from "./repo/employees";
import { figuresHashOf, issuePayslips, writeRun } from "./repo/payroll";
import { setConnection, writeBankCache } from "./repo/bank";
import { appendAudit } from "./audit";
import { runMigrations } from "./migrations";
import { dec } from "./money";

const DOMAIN_COLLECTIONS = [
  "employees", "payroll_runs", "payroll_lines", "payslips", "filings",
  "leave_requests", "audit_log", "counters", "bank_accounts", "bank_transactions",
  "bank_transaction_legs", "bank_counterparties", "bank_connections",
  "reconciliation_matches", "reconciliation_runs", "tax_rule_sets",
];

export async function seedDatabase(db: Db, opts: { withBank: boolean }): Promise<{ employees: number; runs: number; bankAccounts: number }> {
  await runMigrations(db);
  for (const c of DOMAIN_COLLECTIONS) await db.collection(c).deleteMany({});
  const state = buildSeedState();

  // Tax rule register as data.
  await db.collection<{ _id: string; [key: string]: unknown }>("tax_rule_sets").insertOne({
    _id: LT_2026.id, version: `LT-2026 v${LT_2026.version}`, status: "active",
    effectiveFrom: new Date("2026-01-01"), effectiveTo: null, rules: LT_2026, createdBy: "seed",
  });

  for (const emp of state.employees) {
    await db.collection<EmployeeDoc>("employees").insertOne(employeeToDoc(emp, "seed"));
  }

  for (const run of state.runs) {
    const seeded = { ...run, figuresHash: figuresHashOf(run.lines, run.period) };
    await writeRun(db, seeded);
    if (seeded.status === "locked") await issuePayslips(db, seeded);
  }

  for (const f of state.filings) {
    const { id, ...rest } = f;
    const stored: Record<string, unknown> = { ...rest, xml: null, xmlSha256: null };
    for (const k of ["gpmTotal", "insuredTotal", "employeeContribTotal", "employerContribTotal", "payableTotal"]) {
      if (typeof stored[k] === "number") stored[k] = dec(stored[k] as number);
    }
    await db.collection<{ _id: string; [key: string]: unknown }>("filings").insertOne({ _id: id, ...stored });
  }

  for (const lr of state.leaveRequests) {
    const { id, ...rest } = lr;
    await db.collection("leave_requests").insertOne({ _id: id as never, ...rest });
  }

  // Audit seed entries — appended through the hash chain, oldest first.
  const sorted = [...state.audit].sort((a, b) => a.id - b.id);
  for (const entry of sorted) {
    await appendAudit({ actorLabel: entry.actor, action: entry.action, detail: entry.detail }, db);
  }

  let bankAccounts = 0;
  if (opts.withBank) {
    await writeBankCache(db, state.bank);
    await setConnection(db, {
      provider: "revolut", environment: "sandbox", keyName: "seed-fixture (not a real key)",
      keyExpiresAt: null, status: "connected", lastSyncAt: new Date(state.bank.connection.lastSyncAt),
      lastError: null,
    });
    bankAccounts = state.bank.accounts.length;
  } else {
    await setConnection(db, { provider: "revolut", environment: "sandbox", status: "not_connected", keyName: null, lastSyncAt: null, lastError: null });
  }

  return { employees: state.employees.length, runs: state.runs.length, bankAccounts };
}
