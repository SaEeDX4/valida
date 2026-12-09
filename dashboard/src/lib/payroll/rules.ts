/**
 * Versioned Tax Rule Register — Lithuania.
 *
 * Rules are DATA, not code buried in the engine. Every value carries its
 * source. When the state changes a rate, a new RuleSet version is added —
 * old versions are never edited, so any historical payslip can be
 * re-derived exactly as it was calculated at the time.
 *
 * Sources: VMI (State Tax Inspectorate) and Sodra published rates for 2026,
 * as researched in agent2-payroll.md / agent3-benchmark-buyvsbuild.md.
 */

export interface GpmBand {
  /** Annual taxable-income ceiling for this band (Infinity for the top band). */
  upToAnnual: number;
  rate: number;
}

export interface TaxRuleSet {
  id: string;
  country: "LT";
  year: number;
  version: string;
  effectiveFrom: string; // ISO date
  effectiveTo: string; // ISO date
  status: "active" | "expired" | "draft";
  sources: { label: string; note: string }[];
  /** GPM — gyventojų pajamų mokestis (personal income tax), progressive on annual taxable income. */
  gpmBands: GpmBand[];
  /** NPD — neapmokestinamasis pajamų dydis (tax-free allowance), monthly. */
  npd: {
    maxMonthly: number;
    /** Formula: maxMonthly − taperRate × (grossMonthly − threshold), floored at 0. */
    threshold: number;
    taperRate: number;
    /** Lithuanian law: NPD applies ONLY on the employee's written request. */
    requiresWrittenRequest: true;
  };
  sodraEmployee: {
    vsdRate: number; // pension / social insurance
    psdRate: number; // health insurance
    pillarIIRate: number; // optional second-pillar pension, employee-elected
  };
  sodraEmployer: {
    indefiniteRate: number; // risk group I, open-ended contract
    fixedTermRate: number; // fixed-term contract
    /** Employer Sodra in LT is uncapped. */
    capped: false;
  };
  /** Annual ceiling on the employee Sodra contribution base (60 VDU). */
  sodraCeilingAnnual: number;
  minimumWage: { monthly: number; hourly: number };
  filingDeadlines: { gpm313Day: number; samDay: number; note: string };
}

export const LT_2026: TaxRuleSet = {
  id: "LT-2026",
  country: "LT",
  year: 2026,
  version: "1.0",
  effectiveFrom: "2026-01-01",
  effectiveTo: "2026-12-31",
  status: "active",
  sources: [
    {
      label: "VMI — GPM rates 2026",
      note: "Progressive 20% / 25% / 32%; thresholds 36 VDU (€83,237.40) and 60 VDU (€138,729) of annual taxable income (2026 GPM reform).",
    },
    {
      label: "VMI — NPD formula 2026",
      note: "Maximum monthly NPD €747; NPD = 747 − 0.49 × (monthly gross − €1,153); reaches €0 at ≈ €2,677. Applied only on the employee's written request.",
    },
    {
      label: "Sodra — contribution rates 2026",
      note: "Employee 19.50% (VSD 12.52% + PSD 6.98%), +3.00% if the employee participates in pillar II. Employer 1.77% (indefinite) / 2.49% (fixed-term), risk group I, uncapped. Employee base capped at 60 VDU (€138,729) per year.",
    },
    {
      label: "Government of LT — minimum wage 2026",
      note: "€1,153 per month / €7.05 per hour (unskilled work).",
    },
    {
      label: "VMI / Sodra — filing calendar",
      note: "GPM313 monthly declaration and SAM notification, plus GPM and Sodra payments, are due by the 15th of the following month.",
    },
  ],
  gpmBands: [
    { upToAnnual: 83237.4, rate: 0.2 },
    { upToAnnual: 138729.0, rate: 0.25 },
    { upToAnnual: Infinity, rate: 0.32 },
  ],
  npd: { maxMonthly: 747, threshold: 1153, taperRate: 0.49, requiresWrittenRequest: true },
  sodraEmployee: { vsdRate: 0.1252, psdRate: 0.0698, pillarIIRate: 0.03 },
  sodraEmployer: { indefiniteRate: 0.0177, fixedTermRate: 0.0249, capped: false },
  sodraCeilingAnnual: 138729.0,
  minimumWage: { monthly: 1153, hourly: 7.05 },
  filingDeadlines: {
    gpm313Day: 15,
    samDay: 15,
    note: "GPM313 + SAM due by the 15th of the month following the payroll month.",
  },
};

/** All registered rule sets, newest first. The register is append-only. */
export const TAX_RULE_REGISTER: TaxRuleSet[] = [LT_2026];

export function getActiveRuleSet(onDate: Date = new Date()): TaxRuleSet {
  const iso = onDate.toISOString().slice(0, 10);
  const found = TAX_RULE_REGISTER.find(
    (r) => r.status === "active" && r.effectiveFrom <= iso && iso <= r.effectiveTo,
  );
  if (!found) {
    // Hard stop by design: payroll must never silently run on expired rules.
    throw new Error(`No active tax rule set covers ${iso}. Payroll is blocked until a new RuleSet is registered.`);
  }
  return found;
}
