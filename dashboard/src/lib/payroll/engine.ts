/**
 * Lithuanian payroll engine — pure functions, no I/O, no framework.
 *
 * Every figure on a payslip must be traceable to an input, a formula and a
 * RuleSet version. All money is rounded to cents (half-up) at the component
 * level, exactly as a payslip presents it.
 *
 * Method notes (per VMI/Sodra practice):
 *  - GPM is progressive on ANNUAL taxable income, so a month's GPM is the
 *    difference of the cumulative tax before/after this month's taxable pay.
 *  - NPD is a monthly allowance and reduces this month's taxable income.
 *    It is applied ONLY when the employee has filed a written request.
 *  - Employee Sodra (VSD + PSD [+ pillar II]) is charged on the monthly
 *    gross, subject to the annual contribution-base ceiling.
 *  - Employer Sodra is charged on the full monthly gross, uncapped.
 */

import type { TaxRuleSet } from "./rules";

/** Round to cents, half-up, tolerant of binary floating point. */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Progressive income tax on a cumulative annual taxable amount. */
export function progressiveGpm(cumulativeTaxableAnnual: number, rules: TaxRuleSet): number {
  if (cumulativeTaxableAnnual <= 0) return 0;
  let tax = 0;
  let lower = 0;
  for (const band of rules.gpmBands) {
    const upper = Math.min(cumulativeTaxableAnnual, band.upToAnnual);
    if (upper > lower) tax += (upper - lower) * band.rate;
    lower = band.upToAnnual;
    if (cumulativeTaxableAnnual <= band.upToAnnual) break;
  }
  return tax;
}

/** Monthly NPD for a given monthly gross. Returns 0 when not requested. */
export function monthlyNpd(grossMonthly: number, npdRequested: boolean, rules: TaxRuleSet): number {
  if (!npdRequested) return 0;
  const { maxMonthly, threshold, taperRate } = rules.npd;
  const raw = grossMonthly <= threshold ? maxMonthly : maxMonthly - taperRate * (grossMonthly - threshold);
  // NPD can never exceed the income it shelters.
  return round2(Math.max(0, Math.min(raw, grossMonthly)));
}

export type ContractType = "indefinite" | "fixed-term";

export interface PayrollInput {
  /** Gross pay for this month (already includes overtime/bonuses). */
  grossMonthly: number;
  /** Employee has filed a written NPD request. */
  npdRequested: boolean;
  /** Employee participates in pillar-II pension (+3% employee Sodra). */
  pillarII: boolean;
  contractType: ContractType;
  /** Cumulative TAXABLE income (after NPD) earlier this calendar year. */
  ytdTaxableBefore?: number;
  /** Cumulative Sodra contribution base earlier this calendar year. */
  ytdSodraBaseBefore?: number;
}

export interface PayrollResult {
  gross: number;
  npd: number;
  taxableIncome: number;
  gpm: number;
  sodraVsd: number;
  sodraPsd: number;
  sodraPillarII: number;
  /** Total employee Sodra (VSD + PSD + pillar II). */
  sodraEmployee: number;
  /** Gross actually charged Sodra this month (after the annual ceiling). */
  sodraBase: number;
  net: number;
  employerSodra: number;
  employerRate: number;
  totalEmployerCost: number;
  ruleSetId: string;
  ruleSetVersion: string;
}

export function calculateMonthlyPayroll(input: PayrollInput, rules: TaxRuleSet): PayrollResult {
  const gross = round2(input.grossMonthly);
  const ytdTaxableBefore = input.ytdTaxableBefore ?? 0;
  const ytdSodraBaseBefore = input.ytdSodraBaseBefore ?? 0;

  const npd = monthlyNpd(gross, input.npdRequested, rules);
  const taxableIncome = round2(gross - npd);

  // GPM: cumulative progressive difference.
  const gpm = round2(
    progressiveGpm(ytdTaxableBefore + taxableIncome, rules) - progressiveGpm(ytdTaxableBefore, rules),
  );

  // Employee Sodra on this month's base, respecting the annual ceiling.
  const sodraBase = round2(Math.max(0, Math.min(gross, rules.sodraCeilingAnnual - ytdSodraBaseBefore)));
  const sodraVsd = round2(sodraBase * rules.sodraEmployee.vsdRate);
  const sodraPsd = round2(sodraBase * rules.sodraEmployee.psdRate);
  const sodraPillarII = input.pillarII ? round2(sodraBase * rules.sodraEmployee.pillarIIRate) : 0;
  const sodraEmployee = round2(sodraVsd + sodraPsd + sodraPillarII);

  const net = round2(gross - gpm - sodraEmployee);

  const employerRate =
    input.contractType === "fixed-term" ? rules.sodraEmployer.fixedTermRate : rules.sodraEmployer.indefiniteRate;
  const employerSodra = round2(gross * employerRate);
  const totalEmployerCost = round2(gross + employerSodra);

  return {
    gross,
    npd,
    taxableIncome,
    gpm,
    sodraVsd,
    sodraPsd,
    sodraPillarII,
    sodraEmployee,
    sodraBase,
    net,
    employerSodra,
    employerRate,
    totalEmployerCost,
    ruleSetId: rules.id,
    ruleSetVersion: rules.version,
  };
}

/** Display helper: average hours in a month for a weekly-hours contract. */
export function averageMonthlyHours(hoursPerWeek: number): number {
  // (hours/week × 52 weeks) / 12 months, to 2dp — 32 h/week → 138.67 h.
  return round2((hoursPerWeek * 52) / 12);
}

export function hourlyGross(hourlyRate: number, hoursWorked: number): number {
  return round2(hourlyRate * hoursWorked);
}

/**
 * Gross for an hourly contract in an average month.
 * Computed from the UNROUNDED average (32 × 52 / 12 = 138.666… h), so
 * €30/hr × 32 h/week = €4,160.00 exactly — rounding the hours first
 * (138.67 h) would overstate gross by €0.10.
 */
export function monthlyGrossFromWeeklyHours(hourlyRate: number, hoursPerWeek: number): number {
  return round2((hourlyRate * hoursPerWeek * 52) / 12);
}
