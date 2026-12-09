import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "mongodb";
import { startTestDb } from "../testdb";
import { seedDatabase } from "../seedData";
import { createRun, approveRun, lockRun, generateFilings, getRun } from "./payroll";
import { verifyAuditChain } from "../audit";
import { HttpError, type Principal } from "../auth/guard";

function principal(userId: string, name: string, role: Principal["role"]): Principal {
  return {
    userId, email: `${userId.toLowerCase()}@valida.test`, displayName: name, title: "", role,
    employeeId: null, session: { ip: "127.0.0.1" } as Principal["session"],
  };
}

const creator = principal("USR-FIN-1", "Finance Creator", "finance");
const approver = principal("USR-SA-1", "MD Approver", "super_admin");

let db: Db;
let stop: () => Promise<void>;

beforeAll(async () => {
  ({ db, stop } = await startTestDb());
  await seedDatabase(db, { withBank: false });
}, 180_000);

afterAll(async () => { await stop(); });

describe("payroll persistence + four-eyes + figures-hash integrity", () => {
  it("seeded history is in the database (November run locked, payslips issued)", async () => {
    const runs = await db.collection("payroll_runs").countDocuments({});
    expect(runs).toBeGreaterThanOrEqual(1);
    const nov = await getRun("RUN-2026-11", db);
    expect(nov?.status).toBe("locked");
    const payslips = await db.collection("payslips").countDocuments({ period: "2026-11" });
    expect(payslips).toBe(nov?.lines.length);
  });

  it("create → approve (four-eyes) → lock → filings, all persisted server-side", async () => {
    const run = await createRun(creator, "2027-01", {}, db);
    expect(run.status).toBe("calculated");
    // Four-eyes in the DATA layer: the creator cannot approve their own run.
    await expect(approveRun(creator, run.id, db)).rejects.toMatchObject({ status: 403 });
    const approved = await approveRun(approver, run.id, db);
    expect(approved.status).toBe("approved");
    const locked = await lockRun(approver, run.id, db);
    expect(locked.status).toBe("locked");
    const payslips = await db.collection("payslips").countDocuments({ runId: run.id });
    expect(payslips).toBe(run.lines.length);
    // Filings come from the locked run only and equal its line sums.
    const filings = await generateFilings(approver, run.id, db);
    const gpm = filings.find((f) => f.kind === "GPM313");
    const expectedGpm = run.lines.reduce((a, l) => a + l.result.gpm, 0);
    expect(gpm?.payableTotal).toBeCloseTo(expectedGpm, 2);
    const stored = await db.collection("filings").findOne({ runId: run.id, kind: "GPM313" });
    expect(stored?.xmlSha256).toBeTruthy();
  });

  it("a tampered stored line blocks approval — the figures hash is re-verified", async () => {
    const run = await createRun(creator, "2027-02", {}, db);
    const line = await db.collection("payroll_lines").findOne({ runId: run.id });
    await db.collection("payroll_lines").updateOne({ _id: line?._id }, { $inc: { "result.gross": 100 } });
    await expect(approveRun(approver, run.id, db)).rejects.toBeInstanceOf(HttpError);
    const after = await getRun(run.id, db);
    expect(after?.status).toBe("calculated"); // still not approved
  });

  it("the audit log is hash-chained and tamper-evident", async () => {
    const ok = await verifyAuditChain(db);
    expect(ok.ok).toBe(true);
    expect(ok.count).toBeGreaterThan(0);
    const entry = await db.collection("audit_log").findOne({});
    await db.collection("audit_log").updateOne({ _id: entry?._id }, { $set: { detail: "forged detail" } });
    const broken = await verifyAuditChain(db);
    expect(broken.ok).toBe(false);
  });
});
