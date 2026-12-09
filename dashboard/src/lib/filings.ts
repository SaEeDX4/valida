/**
 * Statutory filings — GPM313 (VMI) and SAM (Sodra) generation.
 *
 * Pure functions, no I/O, no framework. A filing is generated ONLY from a
 * LOCKED payroll run, and every figure in it is taken from that run's locked
 * lines — the system never keeps a second, parallel set of numbers for
 * declarations (a payslip↔filing mismatch would be a critical bug).
 *
 * FORMAT CAVEAT (also shown in the UI): the XML below follows the researched
 * FFData structure used by the Lithuanian EDS/EDAS systems (FFData root,
 * Form, Header, per-employee Line elements, Totals) and carries every field
 * the research identified. The exact official XSD has not been validated
 * against the live EDS/EDAS validators in this local build — final schema
 * validation is a go-live task. Nothing here claims official acceptance:
 * a generated file is "Generated", never "Submitted". Submission remains a
 * human act by the Managing Director in EDS/EDAS with a qualified
 * e-signature, after which the receipt number is recorded in the system.
 */

import { round2 } from "./payroll/engine";
import { periodLabel } from "./format";
import type { Employee, PayrollRun } from "./store";

export const FILING_FORMAT_NOTE =
  "Format per researched FFData structure — final schema validation is a go-live task.";

/** Local-build company identity. The registration code is a demo placeholder:
 *  the local build holds sample data only (see BUILD-REPORT). */
export const FILING_COMPANY = {
  name: "VALIDA, MB",
  code: "DEMO-CODE-000",
  codeNote: "Demo placeholder — real company code is entered at production integration.",
};

export type FilingKind = "GPM313" | "SAM";
export type FilingStatus = "generated" | "uploaded" | "accepted";

/* --------------------------------- helpers -------------------------------- */

function assertLocked(run: PayrollRun): void {
  if (run.status !== "locked") {
    throw new Error(
      `Filings can only be generated from a locked payroll run (${run.id} is "${run.status}"). Lock the run first.`,
    );
  }
}

/** Statutory deadline for a period's filings: the 15th of the following month. */
export function filingDeadlineForPeriod(period: string): Date {
  const [y, m] = period.split("-").map(Number);
  return new Date(y, m, 15); // m is 1-based → Date month index m = next month
}

function empName(employees: Employee[], id: string): string {
  const e = employees.find((x) => x.id === id);
  return e ? `${e.firstName} ${e.lastName}` : id;
}

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const amt = (n: number): string => n.toFixed(2);

/* --------------------------------- GPM313 --------------------------------- */

export interface Gpm313Line {
  employeeId: string;
  employeeName: string;
  gross: number;
  npd: number;
  taxableIncome: number;
  gpm: number;
}

export interface Gpm313Data {
  kind: "GPM313";
  period: string;
  runId: string;
  ruleSetId: string;
  lines: Gpm313Line[];
  totals: { gross: number; npd: number; taxableIncome: number; gpm: number };
}

export function buildGpm313Data(run: PayrollRun, employees: Employee[]): Gpm313Data {
  assertLocked(run);
  const lines: Gpm313Line[] = run.lines.map((l) => ({
    employeeId: l.employeeId,
    employeeName: empName(employees, l.employeeId),
    gross: l.result.gross,
    npd: l.result.npd,
    taxableIncome: l.result.taxableIncome,
    gpm: l.result.gpm,
  }));
  const sum = (k: keyof Gpm313Line) =>
    round2(lines.reduce((a, l) => a + (l[k] as number), 0));
  return {
    kind: "GPM313",
    period: run.period,
    runId: run.id,
    ruleSetId: run.ruleSetId,
    lines,
    totals: { gross: sum("gross"), npd: sum("npd"), taxableIncome: sum("taxableIncome"), gpm: sum("gpm") },
  };
}

/* ----------------------------------- SAM ---------------------------------- */

export interface SamLine {
  employeeId: string;
  employeeName: string;
  /** Insured income = the Sodra contribution base actually charged. */
  insuredIncome: number;
  vsd: number;
  psd: number;
  pillarII: number;
  /** Total employee contributions (VSD + PSD + pillar II). */
  employeeTotal: number;
  employerContribution: number;
}

export interface SamData {
  kind: "SAM";
  period: string;
  runId: string;
  ruleSetId: string;
  lines: SamLine[];
  totals: { insuredIncome: number; employeeTotal: number; employerTotal: number };
}

export function buildSamData(run: PayrollRun, employees: Employee[]): SamData {
  assertLocked(run);
  const lines: SamLine[] = run.lines.map((l) => ({
    employeeId: l.employeeId,
    employeeName: empName(employees, l.employeeId),
    insuredIncome: l.result.sodraBase,
    vsd: l.result.sodraVsd,
    psd: l.result.sodraPsd,
    pillarII: l.result.sodraPillarII,
    employeeTotal: l.result.sodraEmployee,
    employerContribution: l.result.employerSodra,
  }));
  return {
    kind: "SAM",
    period: run.period,
    runId: run.id,
    ruleSetId: run.ruleSetId,
    lines,
    totals: {
      insuredIncome: round2(lines.reduce((a, l) => a + l.insuredIncome, 0)),
      employeeTotal: round2(lines.reduce((a, l) => a + l.employeeTotal, 0)),
      employerTotal: round2(lines.reduce((a, l) => a + l.employerContribution, 0)),
    },
  };
}

/* ----------------------------------- XML ---------------------------------- */

function ffDataHeader(formCode: string, formName: string, period: string, runId: string, ruleSetId: string): string[] {
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<!-- ${formCode} generated by the Valida payroll system from locked run ${runId} (${periodLabel(period)}).`,
    `     ${FILING_FORMAT_NOTE}`,
    `     Generated is not submitted: filing happens in EDS/EDAS with the Managing Director's qualified e-signature. -->`,
    `<FFData Version="1.0">`,
    `  <Form FormCode="${formCode}" FormName="${xmlEscape(formName)}">`,
    `    <Header>`,
    `      <PayerName>${xmlEscape(FILING_COMPANY.name)}</PayerName>`,
    `      <PayerCode>${FILING_COMPANY.code}</PayerCode>`,
    `      <Period>${period}</Period>`,
    `      <RuleSet>${xmlEscape(ruleSetId)}</RuleSet>`,
    `      <SourceRun>${runId}</SourceRun>`,
    `    </Header>`,
  ];
}

export function gpm313ToXml(data: Gpm313Data): string {
  const out = ffDataHeader("GPM313", "Mėnesinė pajamų mokesčio deklaracija", data.period, data.runId, data.ruleSetId);
  out.push(`    <Page PageNumber="1">`);
  data.lines.forEach((l, i) => {
    out.push(
      `      <Line LineNumber="${i + 1}">`,
      `        <EmployeeCode>${l.employeeId}</EmployeeCode>`,
      `        <EmployeeName>${xmlEscape(l.employeeName)}</EmployeeName>`,
      `        <GrossIncome>${amt(l.gross)}</GrossIncome>`,
      `        <NpdApplied>${amt(l.npd)}</NpdApplied>`,
      `        <TaxableIncome>${amt(l.taxableIncome)}</TaxableIncome>`,
      `        <Gpm>${amt(l.gpm)}</Gpm>`,
      `      </Line>`,
    );
  });
  out.push(
    `      <Totals>`,
    `        <GrossIncome>${amt(data.totals.gross)}</GrossIncome>`,
    `        <NpdApplied>${amt(data.totals.npd)}</NpdApplied>`,
    `        <TaxableIncome>${amt(data.totals.taxableIncome)}</TaxableIncome>`,
    `        <Gpm>${amt(data.totals.gpm)}</Gpm>`,
    `      </Totals>`,
    `    </Page>`,
    `  </Form>`,
    `</FFData>`,
    ``,
  );
  return out.join("\n");
}

export function samToXml(data: SamData): string {
  const out = ffDataHeader("SAM", "Pranešimas apie apdraustųjų valstybinio socialinio draudimo pradžią ir pajamas", data.period, data.runId, data.ruleSetId);
  out.push(`    <Page PageNumber="1">`);
  data.lines.forEach((l, i) => {
    out.push(
      `      <Line LineNumber="${i + 1}">`,
      `        <EmployeeCode>${l.employeeId}</EmployeeCode>`,
      `        <EmployeeName>${xmlEscape(l.employeeName)}</EmployeeName>`,
      `        <InsuredIncome>${amt(l.insuredIncome)}</InsuredIncome>`,
      `        <VsdContribution>${amt(l.vsd)}</VsdContribution>`,
      `        <PsdContribution>${amt(l.psd)}</PsdContribution>`,
      `        <PillarIIContribution>${amt(l.pillarII)}</PillarIIContribution>`,
      `        <EmployeeContributions>${amt(l.employeeTotal)}</EmployeeContributions>`,
      `        <EmployerContributions>${amt(l.employerContribution)}</EmployerContributions>`,
      `      </Line>`,
    );
  });
  out.push(
    `      <Totals>`,
    `        <InsuredIncome>${amt(data.totals.insuredIncome)}</InsuredIncome>`,
    `        <EmployeeContributions>${amt(data.totals.employeeTotal)}</EmployeeContributions>`,
    `        <EmployerContributions>${amt(data.totals.employerTotal)}</EmployerContributions>`,
    `      </Totals>`,
    `    </Page>`,
    `  </Form>`,
    `</FFData>`,
    ``,
  );
  return out.join("\n");
}

/* --------------------------- payment instructions -------------------------- */

export interface PaymentInstruction {
  kind: FilingKind;
  payee: string;
  /** Official payment code where one exists (VMI), otherwise null. */
  paymentCode: string | null;
  amount: number;
  purpose: string;
}

export function paymentInstructions(run: PayrollRun, employees: Employee[]): PaymentInstruction[] {
  const gpm = buildGpm313Data(run, employees);
  const sam = buildSamData(run, employees);
  return [
    {
      kind: "GPM313",
      payee: "Valstybinė mokesčių inspekcija (VMI)",
      paymentCode: "1311",
      amount: gpm.totals.gpm,
      purpose: `GPM313 — income tax withheld for ${periodLabel(run.period)} · ${FILING_COMPANY.name}`,
    },
    {
      kind: "SAM",
      payee: "Valstybinio socialinio draudimo fondas (Sodra)",
      paymentCode: null,
      amount: round2(sam.totals.employeeTotal + sam.totals.employerTotal),
      purpose: `SAM — social insurance contributions for ${periodLabel(run.period)} · ${FILING_COMPANY.name}`,
    },
  ];
}
