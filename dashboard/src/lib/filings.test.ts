import { describe, it, expect } from "vitest";
import { LT_2026 } from "./payroll/rules";
import { calculateMonthlyPayroll } from "./payroll/engine";
import {
  SEED_EMPLOYEES,
  grossForEmployee,
  runTotals,
  type PayrollRun,
} from "./store";
import {
  buildGpm313Data,
  buildSamData,
  gpm313ToXml,
  samToXml,
  paymentInstructions,
  filingDeadlineForPeriod,
} from "./filings";

/** Build the seeded December 2026 run exactly as the store does, then lock it. */
function decemberRun(status: PayrollRun["status"] = "locked"): PayrollRun {
  const lines = SEED_EMPLOYEES.map((emp) => {
    const { gross, hours } = grossForEmployee(emp);
    return {
      employeeId: emp.id,
      hoursWorked: hours,
      result: calculateMonthlyPayroll(
        { grossMonthly: gross, npdRequested: emp.npdRequested, pillarII: emp.pillarII, contractType: emp.contractType },
        LT_2026,
      ),
      paymentReference: `PAY-2026-12-${emp.id}`,
    };
  });
  return {
    id: "RUN-2026-12",
    period: "2026-12",
    status,
    createdBy: "USR-SHERVIN",
    createdByName: "Shervin Fallahdoust",
    createdAt: "2026-12-09T00:00:00.000Z",
    ruleSetId: LT_2026.id,
    lines,
  };
}

describe("filings — GPM313 from a locked run", () => {
  const run = decemberRun();
  const data = buildGpm313Data(run, SEED_EMPLOYEES);
  const totals = runTotals(run);

  it("totals equal the locked run totals to the cent", () => {
    expect(data.totals.gross).toBe(totals.gross);
    expect(data.totals.gpm).toBe(totals.gpm);
    // Golden figures for the seeded December run (hand-checked in Phase 1):
    expect(data.totals.gross).toBe(9613.0);
    expect(data.totals.gpm).toBe(1657.81);
  });

  it("per-line GPM sums exactly to the declared total", () => {
    const lineSum = Math.round(data.lines.reduce((a, l) => a + l.gpm, 0) * 100) / 100;
    expect(lineSum).toBe(data.totals.gpm);
  });

  it("XML is FFData-structured and its line values sum to the XML total", () => {
    const xml = gpm313ToXml(data);
    expect(xml).toContain("<FFData");
    expect(xml).toContain('FormCode="GPM313"');
    expect(xml).toContain("<Period>2026-12</Period>");
    const lineGpm = [...xml.matchAll(/<Gpm>([\d.]+)<\/Gpm>/g)].map((m) => Number(m[1]));
    // 4 employee lines + 1 totals line
    expect(lineGpm.length).toBe(5);
    const total = lineGpm[lineGpm.length - 1];
    const sum = Math.round(lineGpm.slice(0, -1).reduce((a, b) => a + b, 0) * 100) / 100;
    expect(total).toBe(1657.81);
    expect(sum).toBe(total);
    // The honesty caveat travels inside the file itself.
    expect(xml).toContain("final schema validation is a go-live task");
  });
});

describe("filings — SAM from a locked run", () => {
  const run = decemberRun();
  const data = buildSamData(run, SEED_EMPLOYEES);
  const totals = runTotals(run);

  it("totals equal the locked run totals to the cent", () => {
    expect(data.totals.employeeTotal).toBe(totals.sodraEmployee);
    expect(data.totals.employerTotal).toBe(totals.employerSodra);
    // Golden figures for the seeded December run:
    expect(data.totals.employeeTotal).toBe(1958.54);
    expect(data.totals.employerTotal).toBe(178.45);
    // Nobody hits the Sodra ceiling in this run → insured income = gross.
    expect(data.totals.insuredIncome).toBe(9613.0);
  });

  it("XML carries per-employee insured income and contributions summing to totals", () => {
    const xml = samToXml(data);
    expect(xml).toContain('FormCode="SAM"');
    const ee = [...xml.matchAll(/<EmployeeContributions>([\d.]+)<\/EmployeeContributions>/g)].map((m) => Number(m[1]));
    expect(ee.length).toBe(5); // 4 lines + totals
    const sum = Math.round(ee.slice(0, -1).reduce((a, b) => a + b, 0) * 100) / 100;
    expect(sum).toBe(ee[ee.length - 1]);
    expect(ee[ee.length - 1]).toBe(1958.54);
  });
});

describe("filings — locked-run guard and deadlines", () => {
  it("refuses to generate from a calculated (unlocked) run", () => {
    expect(() => buildGpm313Data(decemberRun("calculated"), SEED_EMPLOYEES)).toThrow(/locked/);
    expect(() => buildSamData(decemberRun("calculated"), SEED_EMPLOYEES)).toThrow(/locked/);
  });

  it("refuses to generate from an approved-but-unlocked run", () => {
    expect(() => buildGpm313Data(decemberRun("approved"), SEED_EMPLOYEES)).toThrow(/locked/);
    expect(() => buildSamData(decemberRun("approved"), SEED_EMPLOYEES)).toThrow(/locked/);
  });

  it("deadline is the 15th of the following month, across the year boundary", () => {
    const d = filingDeadlineForPeriod("2026-12");
    expect(d.getFullYear()).toBe(2027);
    expect(d.getMonth()).toBe(0);
    expect(d.getDate()).toBe(15);
    const j = filingDeadlineForPeriod("2026-06");
    expect(j.getFullYear()).toBe(2026);
    expect(j.getMonth()).toBe(6);
    expect(j.getDate()).toBe(15);
  });

  it("payment instructions carry the exact payable amounts", () => {
    const ins = paymentInstructions(decemberRun(), SEED_EMPLOYEES);
    const gpm = ins.find((i) => i.kind === "GPM313")!;
    const sodra = ins.find((i) => i.kind === "SAM")!;
    expect(gpm.amount).toBe(1657.81);
    expect(gpm.paymentCode).toBe("1311");
    expect(sodra.amount).toBe(2136.99); // 1958.54 employee + 178.45 employer
  });
});
