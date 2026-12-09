import { describe, it, expect } from "vitest";
import { LT_2026 } from "./rules";
import {
  calculateMonthlyPayroll,
  monthlyNpd,
  progressiveGpm,
  averageMonthlyHours,
  monthlyGrossFromWeeklyHours,
} from "./engine";

const R = LT_2026;

describe("GOLDEN — €30/hr × 32 h/week, average month (researched worked example)", () => {
  const gross = monthlyGrossFromWeeklyHours(30, 32);
  const r = calculateMonthlyPayroll(
    { grossMonthly: gross, npdRequested: false, pillarII: false, contractType: "indefinite" },
    R,
  );
  it("average month displays 138.67 h and gross is €4,160.00 exactly", () => {
    expect(averageMonthlyHours(32)).toBe(138.67);
    expect(gross).toBe(4160.0);
  });
  it("GPM is €832.00 (flat 20% — annualised €49,920 is below the 36-VDU band)", () => {
    expect(r.gpm).toBe(832.0);
  });
  it("employee Sodra is €811.20 (19.5%)", () => {
    expect(r.sodraVsd).toBe(520.83);
    expect(r.sodraPsd).toBe(290.37);
    expect(r.sodraEmployee).toBe(811.2);
  });
  it("net pay is €2,516.80", () => {
    expect(r.net).toBe(2516.8);
  });
  it("employer Sodra is €73.63 and total employer cost €4,233.63", () => {
    expect(r.employerSodra).toBe(73.63);
    expect(r.totalEmployerCost).toBe(4233.63);
  });
});

describe("GOLDEN — NPD case: gross €1,500 with written NPD request", () => {
  const r = calculateMonthlyPayroll(
    { grossMonthly: 1500, npdRequested: true, pillarII: false, contractType: "indefinite" },
    R,
  );
  it("NPD = 747 − 0.49 × (1500 − 1153) = €576.97", () => {
    expect(monthlyNpd(1500, true, R)).toBe(576.97);
    expect(r.npd).toBe(576.97);
    expect(r.taxableIncome).toBe(923.03);
  });
  it("GPM €184.61, Sodra €292.50, net €1,022.89", () => {
    expect(r.gpm).toBe(184.61);
    expect(r.sodraEmployee).toBe(292.5);
    expect(r.net).toBe(1022.89);
  });
  it("without a written request, NPD is €0 and net falls to €907.50", () => {
    const noReq = calculateMonthlyPayroll(
      { grossMonthly: 1500, npdRequested: false, pillarII: false, contractType: "indefinite" },
      R,
    );
    expect(noReq.npd).toBe(0);
    expect(noReq.gpm).toBe(300.0);
    expect(noReq.net).toBe(907.5);
  });
});

describe("minimum wage — €1,153/month with NPD request", () => {
  const r = calculateMonthlyPayroll(
    { grossMonthly: 1153, npdRequested: true, pillarII: false, contractType: "indefinite" },
    R,
  );
  it("NPD is the full €747, GPM €81.20, Sodra €224.84, net €846.96", () => {
    expect(r.npd).toBe(747);
    expect(r.gpm).toBe(81.2);
    expect(r.sodraEmployee).toBe(224.84);
    expect(r.net).toBe(846.96);
    expect(r.employerSodra).toBe(20.41);
    expect(r.totalEmployerCost).toBe(1173.41);
  });
});

describe("progressive GPM bands (annual cumulative)", () => {
  it("annual tax on €108,000 taxable = €22,838.13 (20% band + 25% band)", () => {
    expect(Math.round(progressiveGpm(108000, R) * 100) / 100).toBe(22838.13);
  });
  it("a month fully inside the 25% band is taxed at exactly 25%", () => {
    const r = calculateMonthlyPayroll(
      {
        grossMonthly: 5000,
        npdRequested: false,
        pillarII: false,
        contractType: "indefinite",
        ytdTaxableBefore: 90000,
      },
      R,
    );
    expect(r.gpm).toBe(1250.0);
  });
  it("a month fully inside the 32% band is taxed at exactly 32%", () => {
    const r = calculateMonthlyPayroll(
      {
        grossMonthly: 2000,
        npdRequested: false,
        pillarII: false,
        contractType: "indefinite",
        ytdTaxableBefore: 140000,
      },
      R,
    );
    expect(r.gpm).toBe(640.0);
  });
  it("a month straddling the 20%→25% threshold splits across bands", () => {
    // YTD taxable €82,237.40 + €2,000 this month: €1,000 at 20% + €1,000 at 25% = €450
    const r = calculateMonthlyPayroll(
      {
        grossMonthly: 2000,
        npdRequested: false,
        pillarII: false,
        contractType: "indefinite",
        ytdTaxableBefore: 82237.4,
      },
      R,
    );
    expect(r.gpm).toBe(450.0);
  });
});

describe("pillar II (+3% employee Sodra)", () => {
  it("gross €2,000, no NPD: Sodra €450.00, GPM €400.00, net €1,150.00", () => {
    const r = calculateMonthlyPayroll(
      { grossMonthly: 2000, npdRequested: false, pillarII: true, contractType: "indefinite" },
      R,
    );
    expect(r.sodraPillarII).toBe(60.0);
    expect(r.sodraEmployee).toBe(450.0);
    expect(r.gpm).toBe(400.0);
    expect(r.net).toBe(1150.0);
  });
});

describe("Sodra annual ceiling (60 VDU = €138,729)", () => {
  it("only the remaining base under the ceiling is charged", () => {
    const r = calculateMonthlyPayroll(
      {
        grossMonthly: 2000,
        npdRequested: false,
        pillarII: false,
        contractType: "indefinite",
        ytdSodraBaseBefore: 138000,
      },
      R,
    );
    expect(r.sodraBase).toBe(729);
    expect(r.sodraVsd).toBe(91.27);
    expect(r.sodraPsd).toBe(50.88);
    expect(r.sodraEmployee).toBe(142.15);
  });
});

describe("fixed-term contract — employer Sodra 2.49%", () => {
  it("gross €2,000 → employer Sodra €49.80, total cost €2,049.80", () => {
    const r = calculateMonthlyPayroll(
      { grossMonthly: 2000, npdRequested: false, pillarII: false, contractType: "fixed-term" },
      R,
    );
    expect(r.employerRate).toBe(0.0249);
    expect(r.employerSodra).toBe(49.8);
    expect(r.totalEmployerCost).toBe(2049.8);
  });
});

describe("NPD taper edge cases", () => {
  it("NPD reaches €0 at gross €2,677 and stays €0 above it", () => {
    expect(monthlyNpd(2677, true, R)).toBe(0.24);
    expect(monthlyNpd(3000, true, R)).toBe(0);
    expect(monthlyNpd(4160, true, R)).toBe(0);
  });
  it("rounding is stable to the cent", () => {
    expect(calculateMonthlyPayroll(
      { grossMonthly: 1500, npdRequested: true, pillarII: false, contractType: "indefinite" }, R,
    ).net).toBe(1022.89);
  });
});
