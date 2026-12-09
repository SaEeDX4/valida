import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "mongodb";
import { startTestDb } from "../testdb";
import { seedDatabase } from "../seedData";
import { getBankSnapshot, verifyBalanceLaw } from "./bank";

/**
 * DB-backed bank adapter: the seeded Revolut-shaped fixture cache must
 * satisfy the balance law (opening + Σ completed legs = balance) exactly,
 * and the snapshot served to the UI must be the persisted data.
 */
let db: Db;
let stop: () => Promise<void>;

beforeAll(async () => {
  ({ db, stop } = await startTestDb());
  await seedDatabase(db, { withBank: true });
}, 180_000);

afterAll(async () => { await stop(); });

describe("DB-backed bank adapter", () => {
  it("serves the persisted accounts and transactions", async () => {
    const snap = await getBankSnapshot(db);
    expect(snap.connection.status).toBe("connected");
    expect(snap.accounts).toHaveLength(4);
    const main = snap.accounts.find((a) => a.name.includes("Main"));
    expect(main?.balance).toBeCloseTo(54912.12, 2);
    expect(snap.transactions.length).toBeGreaterThanOrEqual(60);
  });

  it("satisfies the balance law on every account, to the cent", async () => {
    const law = await verifyBalanceLaw(db);
    expect(law).toHaveLength(4);
    for (const row of law) {
      expect(row.ok, `${row.accountId}: expected ${row.expected}, actual ${row.actual}`).toBe(true);
      expect(Math.abs(row.expected - row.actual)).toBeLessThan(0.005);
    }
  });

  it("keeps the designed reconciliation exceptions visible (Tomas +€7.00)", async () => {
    const snap = await getBankSnapshot(db);
    const stray = snap.transactions.find((t) => t.reference === "PAY-2026-11-EMP005");
    expect(stray).toBeTruthy();
  });
});
