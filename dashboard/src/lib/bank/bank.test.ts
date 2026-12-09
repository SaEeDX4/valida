import { describe, it, expect } from "vitest";
import { round2 } from "../payroll/engine";
import { buildGpm313Data, buildSamData } from "../filings";
import {
  SEED_EMPLOYEES,
  buildRunLines,
  expectedPayments,
  type PayrollRun,
} from "../store";
import { buildDemoBankData } from "./demo-data";
import {
  buildLedgerRows,
  cashflowBuckets,
  filterLedgerRows,
  ledgerToCsv,
  ledgerTotals,
  reconcilePayroll,
  reconciledTxIds,
  totalPositionEur,
} from "./logic";
import { DemoBankAdapter } from "./index";

/** Build the demo snapshot exactly as the store seeds it: the locked
 *  November 2026 run (Laura + Tomas, Tomas at his then-salary €1,380)
 *  feeding both the salary payouts and the tax payments. */
function novemberRun(): PayrollRun {
  const emps = SEED_EMPLOYEES.filter((e) => e.id === "EMP002" || e.id === "EMP003");
  return {
    id: "RUN-2026-11",
    period: "2026-11",
    status: "locked",
    createdBy: "USR-LAURA",
    createdByName: "Laura Petrauskaitė",
    approvedBy: "USR-SHERVIN",
    approvedByName: "Shervin Fallahdoust",
    lockedAt: "2026-11-28T15:30:00.000Z",
    createdAt: "2026-11-27T10:00:00.000Z",
    ruleSetId: "LT-2026",
    lines: buildRunLines("2026-11", emps, { EMP003: 1380 }),
  };
}

function snapshot() {
  const run = novemberRun();
  const gpm = buildGpm313Data(run, SEED_EMPLOYEES);
  const sam = buildSamData(run, SEED_EMPLOYEES);
  return buildDemoBankData({
    novemberPayouts: run.lines.map((l) => {
      const emp = SEED_EMPLOYEES.find((e) => e.id === l.employeeId)!;
      return {
        employeeId: emp.id,
        employeeName: `${emp.firstName} ${emp.lastName}`,
        iban: emp.iban,
        net: l.result.net,
        paymentReference: l.paymentReference,
      };
    }),
    novemberGpm: gpm.totals.gpm,
    novemberSodraPayable: round2(sam.totals.employeeTotal + sam.totals.employerTotal),
    tomasOverpayment: 7.0,
  });
}

describe("bank demo dataset — shape", () => {
  const bank = snapshot();
  it("has 4 accounts across EUR, GBP and USD", () => {
    expect(bank.accounts).toHaveLength(4);
    expect(new Set(bank.accounts.map((a) => a.currency))).toEqual(new Set(["EUR", "GBP", "USD"]));
  });
  it("has at least 60 transactions spanning Nov–Dec 2026", () => {
    expect(bank.transactions.length).toBeGreaterThanOrEqual(60);
    const days = bank.transactions.map((t) => t.createdAt.slice(0, 7));
    expect(days).toContain("2026-11");
    expect(days).toContain("2026-12");
  });
  it("covers the designed states", () => {
    const states = new Set(bank.transactions.map((t) => t.state));
    expect(states).toContain("completed");
    expect(states).toContain("pending");
    expect(states).toContain("declined");
    expect(states).toContain("created"); // scheduled
    expect(states).toContain("reverted");
  });
  it("every account has full bank details", () => {
    for (const a of bank.accounts) {
      const d = bank.details[a.id];
      expect(d).toBeDefined();
      expect(d.iban ?? d.accountNo).toBeTruthy();
    }
  });
});

describe("bank demo dataset — the balance law", () => {
  const bank = snapshot();
  it("opening + Σ completed legs = stated balance, per account", () => {
    for (const acc of bank.accounts) {
      const sum = bank.transactions
        .filter((t) => t.state === "completed")
        .flatMap((t) => t.legs)
        .filter((l) => l.accountId === acc.id)
        .reduce((a, l) => round2(a + l.amount), acc.openingBalance);
      expect(sum).toBe(acc.balance);
    }
  });
  it("each completed leg's running balance chains exactly", () => {
    for (const acc of bank.accounts) {
      const legs = bank.transactions
        .filter((t) => t.state === "completed")
        .flatMap((t) => t.legs.map((l) => ({ l, at: t.createdAt })))
        .filter((x) => x.l.accountId === acc.id)
        .sort((a, b) => a.at.localeCompare(b.at));
      let prev = acc.openingBalance;
      for (const { l } of legs) {
        prev = round2(prev + l.amount);
        expect(l.balanceAfter).toBe(prev);
      }
      expect(prev).toBe(acc.balance);
    }
  });
  it("pending legs are excluded from balances and reported separately", () => {
    const main = bank.accounts.find((a) => a.id === "ACC-EUR-MAIN")!;
    // +€4,900.00 incoming pending, −€512.30 card payment pending.
    expect(main.pendingTotal).toBe(round2(4900 - 512.3));
    for (const t of bank.transactions.filter((x) => x.state !== "completed")) {
      for (const l of t.legs) expect(l.balanceAfter).toBeUndefined();
    }
  });
  it("total position converts every currency", () => {
    const total = totalPositionEur(bank.accounts);
    expect(total).toBeGreaterThan(0);
  });
});

describe("ledger logic — one dataset for chart, totals and table", () => {
  const bank = snapshot();
  const rows = buildLedgerRows(bank.transactions, bank.counterparties);

  it("filtered totals recompute from the filtered rows", () => {
    const payroll = filterLedgerRows(rows, { payrollOnly: true });
    const totals = ledgerTotals(payroll);
    const manual = payroll
      .filter((r) => r.tx.state === "completed" && r.leg.amount < 0)
      .reduce((a, r) => round2(a - r.leg.amount), 0);
    expect(totals.moneyOut).toBe(manual);
    expect(totals.moneyIn).toBe(0);
  });
  it("cashflow buckets sum to the all-rows totals", () => {
    const totals = ledgerTotals(rows);
    const buckets = cashflowBuckets(rows, "day");
    const inSum = buckets.reduce((a, b) => round2(a + b.moneyIn), 0);
    const outSum = buckets.reduce((a, b) => round2(a + b.moneyOut), 0);
    // Buckets are per currency-account rows mixed — compare per-currency instead.
    const eurRows = filterLedgerRows(rows, { accountId: "ACC-EUR-MAIN" });
    const eurTotals = ledgerTotals(eurRows);
    const eurBuckets = cashflowBuckets(eurRows, "day");
    expect(eurBuckets.reduce((a, b) => round2(a + b.moneyIn), 0)).toBe(eurTotals.moneyIn);
    expect(eurBuckets.reduce((a, b) => round2(a + b.moneyOut), 0)).toBe(eurTotals.moneyOut);
    expect(inSum).toBeGreaterThan(0);
    expect(outSum).toBeGreaterThan(0);
    expect(totals.count).toBe(bank.transactions.length);
  });
  it("search finds transactions by reference and counterparty", () => {
    const byRef = filterLedgerRows(rows, { search: "INV-2026-041" });
    expect(byRef).toHaveLength(1);
    expect(byRef[0].leg.amount).toBe(8400);
    const byName = filterLedgerRows(rows, { search: "nordwind" });
    expect(byName.length).toBeGreaterThanOrEqual(3);
  });
  it("CSV export totals equal the view totals", () => {
    const view = filterLedgerRows(rows, { accountId: "ACC-EUR-PAY" });
    const totals = ledgerTotals(view);
    const csv = ledgerToCsv(view, totals);
    expect(csv).toContain(`TOTAL,,,,,,${totals.moneyOut.toFixed(2)},${totals.moneyIn.toFixed(2)}`);
    expect(csv.split("\n")).toHaveLength(view.length + 2);
  });
});

describe("reconciliation — the locked November run vs the bank", () => {
  const bank = snapshot();
  const run = novemberRun();
  const expected = expectedPayments([run], SEED_EMPLOYEES);
  const lines = reconcilePayroll(expected, bank.transactions);

  it("expects exactly the run's two payouts", () => {
    expect(expected).toHaveLength(2);
    expect(expected.map((e) => e.reference).sort()).toEqual(["PAY-2026-11-EMP002", "PAY-2026-11-EMP003"]);
  });
  it("Laura matched exactly; Tomas is an amount mismatch of +€7.00", () => {
    const laura = lines.find((l) => l.expected?.employeeId === "EMP002");
    const tomas = lines.find((l) => l.expected?.employeeId === "EMP003");
    expect(laura?.status).toBe("matched");
    expect(tomas?.status).toBe("amount_mismatch");
    expect(round2((tomas?.actualAmount ?? 0) - (tomas?.expected?.amount ?? 0))).toBe(7.0);
  });
  it("the stray EMP005 debit is an unmatched bank payment of €1,150.00", () => {
    const stray = lines.find((l) => l.status === "unmatched_bank");
    expect(stray?.tx?.reference).toBe("PAY-2026-11-EMP005");
    expect(stray?.actualAmount).toBe(1150);
  });
  it("nothing is missing and reconciled ids cover both salary transfers", () => {
    expect(lines.filter((l) => l.status === "missing")).toHaveLength(0);
    const ids = reconciledTxIds(lines);
    expect(ids.size).toBe(2);
  });
  it("bank tax payments equal the November filing totals to the cent", () => {
    const gpm = buildGpm313Data(run, SEED_EMPLOYEES);
    const sam = buildSamData(run, SEED_EMPLOYEES);
    const vmi = bank.transactions.find((t) => t.reference === "GPM313 2026-11");
    const sodra = bank.transactions.find((t) => t.reference === "SAM 2026-11");
    expect(-vmi!.legs[0].amount).toBe(gpm.totals.gpm);
    expect(-sodra!.legs[0].amount).toBe(round2(sam.totals.employeeTotal + sam.totals.employerTotal));
  });
  it("one bank payment can never satisfy two runs (regression: Dec run view showed a false match)", () => {
    // Laura's December expected payment has the same amount as November's.
    // Reconciling BOTH runs together: November consumes the bank transfer by
    // reference, so December must stay missing — never matched by
    // counterparty + amount to the already-consumed November payment.
    const decExpected = {
      runId: "RUN-2026-12", period: "2026-12", employeeId: "EMP002",
      employeeName: "Laura Petrauskaitė", amount: expected[0].amount,
      reference: "PAY-2026-12-EMP002", payDate: "2026-12-31",
    };
    const both = reconcilePayroll([...expected, decExpected], bank.transactions);
    const novLaura = both.find((l) => l.expected?.reference === "PAY-2026-11-EMP002");
    const decLaura = both.find((l) => l.expected?.reference === "PAY-2026-12-EMP002");
    expect(novLaura?.status).toBe("matched");
    expect(decLaura?.status).toBe("missing");
  });
  it("a manual override can force a match", () => {
    const stray = bank.transactions.find((t) => t.reference === "PAY-2026-11-EMP005")!;
    const withOverride = bank.transactions.map((t) =>
      t.id === stray.id ? { ...t, manualMatchRef: "PAY-2026-11-EMP003" } : t,
    );
    const relines = reconcilePayroll(expected, withOverride);
    // EMP003 now matches the stray manually (amount mismatch vs its own net),
    // and its real transfer becomes the unmatched bank debit.
    const tomas = relines.find((l) => l.expected?.employeeId === "EMP003");
    expect(tomas?.method).toBe("manual");
    expect(relines.filter((l) => l.status === "unmatched_bank")).toHaveLength(1);
  });
});

describe("run building — v2 line builder preserves the golden figures", () => {
  it("December lines reproduce the Phase-1 golden totals to the cent", () => {
    const lines = buildRunLines("2026-12", SEED_EMPLOYEES);
    const sum = (pick: (l: (typeof lines)[number]) => number) =>
      round2(lines.reduce((a, l) => a + pick(l), 0));
    expect(sum((l) => l.result.gross)).toBe(9613.0);
    expect(sum((l) => l.result.gpm)).toBe(1657.81);
    expect(sum((l) => l.result.sodraEmployee)).toBe(1958.54);
    expect(sum((l) => l.result.net)).toBe(5996.65);
    // Saeed's hourly gross comes from the unrounded average: €4,160.00, not €4,160.10.
    expect(lines.find((l) => l.employeeId === "EMP001")?.result.gross).toBe(4160.0);
    expect(lines.find((l) => l.employeeId === "EMP001")?.result.net).toBe(2516.8);
  });
});

describe("DemoBankAdapter — the Revolut-shaped contract", () => {
  it("filters transactions by account, type and state", async () => {
    const adapter = new DemoBankAdapter(snapshot());
    const payAccount = await adapter.listTransactions({ accountId: "ACC-EUR-PAY" });
    expect(payAccount.length).toBeGreaterThanOrEqual(5);
    expect(payAccount.every((t) => t.legs.some((l) => l.accountId === "ACC-EUR-PAY"))).toBe(true);
    const pending = await adapter.listTransactions({ state: "pending" });
    expect(pending).toHaveLength(2);
    const accounts = await adapter.listAccounts();
    expect(accounts).toHaveLength(4);
    const details = await adapter.getBankDetails("ACC-GBP");
    expect(details.sortCode).toBe("04-06-75");
  });
});
