/**
 * Demo bank dataset — a Revolut-shaped snapshot for the local build.
 *
 * HONESTY: this is sample data, generated locally, and the UI labels it
 * "Demo dataset" everywhere it matters. It exists so every bank feature
 * (filters, chart, reconciliation, exports) can be verified end-to-end
 * before the real read-only Revolut connection is wired at go-live.
 *
 * CONSISTENCY LAW (asserted in bank.test.ts): account balances are never
 * written by hand — the builder walks every completed leg in date order,
 * chains each leg's running balance, and the account balance IS the final
 * running balance. November salary payouts and the VMI/Sodra tax payments
 * are injected from the payroll module's own locked November run and its
 * filing builders, so bank figures and payroll figures cannot drift.
 *
 * Fee convention: a leg's `fee` is a component INCLUDED in the leg amount
 * (e.g. an exchange debit of €1,000.00 with a €6.00 fee converts the
 * remaining €994.00). The drawer breakdown presents it that way.
 */

import { round2 } from "../payroll/engine";
import type {
  BankAccount,
  BankCounterparty,
  BankDetails,
  BankSnapshot,
  BankTransaction,
  BankTxState,
  BankTxType,
} from "./types";

export interface PayrollPayoutInput {
  employeeId: string;
  employeeName: string;
  iban: string;
  net: number;
  paymentReference: string; // PAY-2026-11-EMP001
}

export interface DemoBankInput {
  /** Salary payouts of the locked November 2026 run. */
  novemberPayouts: PayrollPayoutInput[];
  /** GPM total of the November run (from buildGpm313Data). */
  novemberGpm: number;
  /** Employee + employer Sodra of the November run (from buildSamData). */
  novemberSodraPayable: number;
  /** Deliberate exception: Tomas was overpaid by this much in November. */
  tomasOverpayment: number;
}

export const DEMO_LAST_SYNC = "2026-12-08T16:42:00.000Z";

/* ------------------------------ static parts ------------------------------ */

const ACCOUNTS: { id: string; name: string; currency: string; opening: number }[] = [
  { id: "ACC-EUR-MAIN", name: "Main operating", currency: "EUR", opening: 42500.0 },
  { id: "ACC-EUR-PAY", name: "Payroll", currency: "EUR", opening: 15000.0 },
  { id: "ACC-GBP", name: "GBP account", currency: "GBP", opening: 6200.0 },
  { id: "ACC-USD", name: "USD account", currency: "USD", opening: 9800.0 },
];

const DETAILS: Record<string, BankDetails> = {
  "ACC-EUR-MAIN": {
    accountId: "ACC-EUR-MAIN", iban: "LT77 2140 0101 0000 1001", bic: "REVOLT21",
    beneficiary: "VALIDA, MB", beneficiaryAddress: "Vilnius, Lithuania",
    bankCountry: "LT", schemes: ["SEPA"], estimatedTime: "Within 1 business day",
  },
  "ACC-EUR-PAY": {
    accountId: "ACC-EUR-PAY", iban: "LT77 2140 0101 0000 1002", bic: "REVOLT21",
    beneficiary: "VALIDA, MB", beneficiaryAddress: "Vilnius, Lithuania",
    bankCountry: "LT", schemes: ["SEPA"], estimatedTime: "Within 1 business day",
  },
  "ACC-GBP": {
    accountId: "ACC-GBP", sortCode: "04-06-75", accountNo: "88214001",
    beneficiary: "VALIDA, MB", beneficiaryAddress: "Vilnius, Lithuania",
    bankCountry: "GB", schemes: ["Faster Payments", "SWIFT"], estimatedTime: "Within a few hours",
  },
  "ACC-USD": {
    accountId: "ACC-USD", routingNumber: "021000021", accountNo: "214001001003",
    beneficiary: "VALIDA, MB", beneficiaryAddress: "Vilnius, Lithuania",
    bankCountry: "US", schemes: ["ACH", "SWIFT"], estimatedTime: "1–3 business days",
  },
};

function counterparties(payouts: PayrollPayoutInput[]): BankCounterparty[] {
  const base: BankCounterparty[] = [
    { id: "CP-NORDWIND", name: "Nordwind GmbH", profileType: "company", country: "DE", state: "active", iban: "DE89 3704 0044 0532 0130 00" },
    { id: "CP-ORBITAL", name: "Orbital Labs Inc", profileType: "company", country: "US", state: "active" },
    { id: "CP-ACME", name: "Acme Retail Group Ltd", profileType: "company", country: "GB", state: "active" },
    { id: "CP-BALTIC", name: "Baltic Systems, UAB", profileType: "company", country: "LT", state: "active", iban: "LT12 1000 0111 0100 1000" },
    { id: "CP-LANDLORD", name: "Vilniaus NT, UAB", profileType: "company", country: "LT", state: "active", iban: "LT44 7300 0101 2345 6789" },
    { id: "CP-STUDIO", name: "Studio Forma, MB", profileType: "company", country: "LT", state: "active", iban: "LT91 4010 0510 0123 4567" },
    { id: "CP-VMI", name: "Valstybinė mokesčių inspekcija (VMI)", profileType: "company", country: "LT", state: "active", iban: "LT05 7044 0600 0788 7175" },
    { id: "CP-SODRA", name: "Valstybinio socialinio draudimo fondas (Sodra)", profileType: "company", country: "LT", state: "active", iban: "LT60 1010 0510 0123 4567" },
    { id: "CP-ERGO", name: "ERGO Insurance SE", profileType: "company", country: "LT", state: "active" },
    // A namesake who is NOT an employee — the stray payroll-referenced debit.
    { id: "CP-STRANGER", name: "M. Kazlauskas", profileType: "personal", country: "LT", state: "active", iban: "LT63 4010 0998 8776 6554" },
  ];
  const employees: BankCounterparty[] = payouts.map((p) => ({
    id: `CP-${p.employeeId}`,
    name: p.employeeName,
    profileType: "personal",
    country: "LT",
    state: "active",
    iban: p.iban,
  }));
  return [...base, ...employees];
}

/* ------------------------------ tx scripting ------------------------------ */

interface LegSpec {
  account: string;
  amount: number;
  fee?: number;
  counterpartyId?: string;
  counterpartyType?: "self" | "revolut" | "external";
  description: string;
  billAmount?: number;
  billCurrency?: string;
}

interface TxSpec {
  date: string;
  type: BankTxType;
  state?: BankTxState;
  reference?: string;
  category: string;
  reasonCode?: string;
  scheduledFor?: string;
  legs: LegSpec[];
}

const MAIN = "ACC-EUR-MAIN";
const PAY = "ACC-EUR-PAY";
const GBP = "ACC-GBP";
const USD = "ACC-USD";

function script(input: DemoBankInput): TxSpec[] {
  const txs: TxSpec[] = [];
  const add = (t: TxSpec) => txs.push(t);
  const card = (date: string, account: string, merchant: string, amount: number, category: string, extra?: Partial<TxSpec>) =>
    add({ date, type: "card_payment", category, legs: [{ account, amount: -amount, description: merchant }], ...extra });
  const transferIn = (date: string, account: string, cp: string, amount: number, reference: string, description: string) =>
    add({ date, type: "transfer", category: "Revenue", reference, legs: [{ account, amount, counterpartyId: cp, counterpartyType: "external", description }] });
  const transferOut = (date: string, account: string, cp: string, amount: number, reference: string, category: string, description: string) =>
    add({ date, type: "transfer", category, reference, legs: [{ account, amount: -amount, counterpartyId: cp, counterpartyType: "external", description }] });

  /* ------------------------------- November ------------------------------ */
  add({ date: "2026-11-02T09:12:00.000Z", type: "topup", category: "Funding",
    legs: [{ account: MAIN, amount: 5000, description: "Top-up from linked bank account" }] });
  card("2026-11-02T12:40:00.000Z", MAIN, "Café Vero — office coffee", 12.4, "Office");
  transferIn("2026-11-03T10:24:00.000Z", MAIN, "CP-NORDWIND", 8400, "INV-2026-041", "Payment for INV-2026-041 — security audit, phase 1");
  card("2026-11-04T03:15:00.000Z", MAIN, "Cloudhost SIA — hosting", 189.99, "Software & hosting");
  transferOut("2026-11-05T08:03:00.000Z", MAIN, "CP-LANDLORD", 950, "Rent 2026-11", "Rent", "Office rent — November 2026");
  transferIn("2026-11-05T14:31:00.000Z", MAIN, "CP-BALTIC", 1875, "INV-2026-042", "Payment for INV-2026-042 — monitoring setup");
  card("2026-11-06T11:02:00.000Z", MAIN, "Figma — design seats", 45, "Software & hosting");
  // FX: EUR → USD. Fee €6.00 included in the debit; received = (2000 − 6) × 1.0865.
  add({ date: "2026-11-09T09:44:00.000Z", type: "exchange", category: "FX", reference: "FX-2026-1109",
    legs: [
      { account: MAIN, amount: -2000, fee: 6, counterpartyType: "self", description: "Exchanged to USD", billAmount: round2((2000 - 6) * 1.0865), billCurrency: "USD" },
      { account: USD, amount: round2((2000 - 6) * 1.0865), counterpartyType: "self", description: "Exchanged from EUR", billAmount: -2000, billCurrency: "EUR" },
    ] });
  card("2026-11-09T15:20:00.000Z", MAIN, "Staples — office supplies", 86.3, "Office");
  card("2026-11-10T08:15:00.000Z", MAIN, "Bolt — client visit", 18.2, "Travel");
  transferIn("2026-11-10T16:05:00.000Z", USD, "CP-ORBITAL", 4750, "INV-2026-038", "Payment for INV-2026-038 — platform review");
  card("2026-11-11T09:31:00.000Z", GBP, "Linear — issue tracking", 96, "Software & hosting");
  transferIn("2026-11-12T10:11:00.000Z", GBP, "CP-ACME", 3150, "INV-2026-039", "Payment for INV-2026-039 — retail security review");
  transferOut("2026-11-12T13:52:00.000Z", MAIN, "CP-ERGO", 210, "Policy LT-2026-881", "Insurance", "Cyber insurance — quarterly premium");
  add({ date: "2026-11-13T07:00:00.000Z", type: "fee", category: "Bank fees",
    legs: [{ account: MAIN, amount: -35, description: "Revolut Business plan fee — Grow" }] });
  card("2026-11-14T18:22:00.000Z", GBP, "Apple — hardware accessory", 129, "Office");
  card("2026-11-15T13:44:00.000Z", MAIN, "Maxima — office supplies", 42.75, "Office");
  card("2026-11-16T03:12:00.000Z", MAIN, "Amazon Web Services", 412.37, "Software & hosting");
  transferOut("2026-11-17T10:41:00.000Z", MAIN, "CP-STUDIO", 600, "SF-2026-118", "Contractors", "Brand design support — Studio Forma");
  transferIn("2026-11-18T09:26:00.000Z", MAIN, "CP-NORDWIND", 6200, "INV-2026-044", "Payment for INV-2026-044 — security audit, phase 2");
  card("2026-11-18T20:14:00.000Z", MAIN, "Uber — client visit", 23.6, "Travel");
  card("2026-11-19T08:47:00.000Z", MAIN, "Google Workspace", 128.4, "Software & hosting");
  add({ date: "2026-11-19T12:00:00.000Z", type: "topup", state: "reverted", category: "Funding", reasonCode: "returned_by_sender_bank",
    legs: [{ account: MAIN, amount: 300, description: "Top-up from linked bank account — returned by the sending bank" }] });
  add({ date: "2026-11-20T09:00:00.000Z", type: "transfer", category: "Internal transfer", reference: "Payroll funding 2026-11",
    legs: [
      { account: MAIN, amount: -9000, counterpartyType: "self", description: "To Payroll account — November payroll funding" },
      { account: PAY, amount: 9000, counterpartyType: "self", description: "From Main operating — November payroll funding" },
    ] });
  transferIn("2026-11-21T11:36:00.000Z", MAIN, "CP-BALTIC", 2340, "INV-2026-046", "Payment for INV-2026-046 — monitoring, November");
  add({ date: "2026-11-23T10:02:00.000Z", type: "refund", category: "Software & hosting", reference: "Refund — Cloudhost",
    legs: [{ account: MAIN, amount: 50, description: "Cloudhost SIA — partial refund, November hosting" }] });
  transferIn("2026-11-24T15:44:00.000Z", USD, "CP-ORBITAL", 3980, "INV-2026-045", "Payment for INV-2026-045 — platform review, milestone 2");
  card("2026-11-22T19:31:00.000Z", GBP, "Booking.com — client trip", 210, "Travel");
  card("2026-11-25T09:19:00.000Z", MAIN, "Zoom — video conferencing", 139.9, "Software & hosting");
  // FX: USD → EUR. Fee $7.50 included; received = (3000 − 7.50) × 0.9165.
  add({ date: "2026-11-26T10:37:00.000Z", type: "exchange", category: "FX", reference: "FX-2026-1126",
    legs: [
      { account: USD, amount: -3000, fee: 7.5, counterpartyType: "self", description: "Exchanged to EUR", billAmount: round2((3000 - 7.5) * 0.9165), billCurrency: "EUR" },
      { account: MAIN, amount: round2((3000 - 7.5) * 0.9165), counterpartyType: "self", description: "Exchanged from USD", billAmount: -3000, billCurrency: "USD" },
    ] });
  card("2026-11-27T17:03:00.000Z", GBP, "Trainline — client travel", 64.2, "Travel");
  card("2026-11-28T13:25:00.000Z", MAIN, "B1.lt — accounting software", 59, "Software & hosting");
  card("2026-11-29T12:36:00.000Z", MAIN, "Hesburger — team lunch", 38.5, "Team");
  // November salary payouts — amounts injected from the locked November run.
  for (const p of input.novemberPayouts) {
    const overpaid = p.employeeId === "EMP003" ? input.tomasOverpayment : 0;
    add({ date: "2026-11-30T09:05:00.000Z", type: "transfer", category: "Payroll", reference: p.paymentReference,
      legs: [{ account: PAY, amount: -round2(p.net + overpaid), counterpartyId: `CP-${p.employeeId}`, counterpartyType: "external",
        description: `Salary — ${p.employeeName}, November 2026` }] });
  }
  // Stray payroll-referenced debit to a namesake who is not an employee.
  add({ date: "2026-11-30T09:07:00.000Z", type: "transfer", category: "Payroll", reference: "PAY-2026-11-EMP005",
    legs: [{ account: PAY, amount: -1150, counterpartyId: "CP-STRANGER", counterpartyType: "external",
      description: "Salary — M. Kazlauskas, November 2026" }] });
  add({ date: "2026-11-30T23:59:00.000Z", type: "fee", category: "Bank fees",
    legs: [{ account: PAY, amount: -3.2, description: "Payment fees — November salary transfers" }] });

  /* ------------------------------- December ------------------------------ */
  transferOut("2026-12-01T08:02:00.000Z", MAIN, "CP-LANDLORD", 950, "Rent 2026-12", "Rent", "Office rent — December 2026");
  add({ date: "2026-12-01T09:15:00.000Z", type: "topup", category: "Funding",
    legs: [{ account: MAIN, amount: 2500, description: "Top-up from linked bank account" }] });
  card("2026-12-01T12:18:00.000Z", MAIN, "Café Vero — office coffee", 9.8, "Office");
  add({ date: "2026-12-02T09:00:00.000Z", type: "transfer", category: "Internal transfer", reference: "Payroll funding 2026-12",
    legs: [
      { account: MAIN, amount: -8000, counterpartyType: "self", description: "To Payroll account — December payroll funding" },
      { account: PAY, amount: 8000, counterpartyType: "self", description: "From Main operating — December payroll funding" },
    ] });
  transferIn("2026-12-02T10:52:00.000Z", MAIN, "CP-NORDWIND", 7650, "INV-2026-047", "Payment for INV-2026-047 — managed monitoring");
  card("2026-12-02T16:40:00.000Z", GBP, "GitHub — seats", 84, "Software & hosting");
  card("2026-12-03T03:11:00.000Z", MAIN, "Cloudhost SIA — hosting", 189.99, "Software & hosting");
  transferIn("2026-12-03T11:29:00.000Z", MAIN, "CP-BALTIC", 1980, "INV-2026-048", "Payment for INV-2026-048 — monitoring, December");
  card("2026-12-03T19:26:00.000Z", MAIN, "Adobe — creative seats", 86.99, "Software & hosting",
    { state: "declined", reasonCode: "card_limit_exceeded" });
  transferIn("2026-12-04T09:58:00.000Z", GBP, "CP-ACME", 2480, "INV-2026-051", "Payment for INV-2026-051 — retail security review, phase 2");
  card("2026-12-04T03:17:00.000Z", MAIN, "Amazon Web Services", 438.12, "Software & hosting");
  card("2026-12-04T21:12:00.000Z", MAIN, "Bolt — airport transfer", 15.4, "Travel");
  transferOut("2026-12-05T10:14:00.000Z", MAIN, "CP-STUDIO", 750, "SF-2026-121", "Contractors", "Brand design support — Studio Forma, December");
  // November taxes — amounts injected from the November run's filing builders.
  add({ date: "2026-12-05T11:03:00.000Z", type: "tax", category: "Taxes", reference: "GPM313 2026-11",
    legs: [{ account: MAIN, amount: -input.novemberGpm, counterpartyId: "CP-VMI", counterpartyType: "external",
      description: "GPM (income tax) for November 2026 — payment code 1311" }] });
  add({ date: "2026-12-05T11:04:00.000Z", type: "tax", category: "Taxes", reference: "SAM 2026-11",
    legs: [{ account: MAIN, amount: -input.novemberSodraPayable, counterpartyId: "CP-SODRA", counterpartyType: "external",
      description: "Sodra contributions for November 2026 (employee + employer)" }] });
  card("2026-12-05T16:27:00.000Z", MAIN, "Maxima — office supplies", 27.3, "Office");
  card("2026-12-06T13:33:00.000Z", GBP, "Slack — workspace", 78, "Software & hosting");
  card("2026-12-06T20:05:00.000Z", MAIN, "Rimi — team dinner", 132.45, "Team");
  transferIn("2026-12-07T09:41:00.000Z", USD, "CP-ORBITAL", 5260, "INV-2026-049", "Payment for INV-2026-049 — platform review, milestone 3");
  card("2026-12-07T15:12:00.000Z", MAIN, "Staples — office supplies", 64.1, "Office");
  card("2026-12-07T18:48:00.000Z", MAIN, "Delta Air Lines — flights", 512.3, "Travel", { state: "pending" });
  transferIn("2026-12-08T09:20:00.000Z", MAIN, "CP-NORDWIND", 4900, "INV-2026-050", "Payment for INV-2026-050 — managed monitoring, advance");
  // The pending incoming transfer above is pending, not completed:
  txs[txs.length - 1].state = "pending";
  add({ date: "2026-12-08T07:00:00.000Z", type: "fee", category: "Bank fees",
    legs: [{ account: MAIN, amount: -35, description: "Revolut Business plan fee — Grow" }] });
  card("2026-12-08T14:02:00.000Z", MAIN, "Cursor — AI tooling seats", 40, "Software & hosting");
  // Scheduled rent — created, not yet due; excluded from balances.
  add({ date: "2026-12-08T16:00:00.000Z", type: "transfer", state: "created", category: "Rent", reference: "Rent 2027-01",
    scheduledFor: "2027-01-05T08:00:00.000Z",
    legs: [{ account: MAIN, amount: -950, counterpartyId: "CP-LANDLORD", counterpartyType: "external",
      description: "Office rent — January 2027 (scheduled)" }] });

  return txs;
}

/* -------------------------------- builder --------------------------------- */

export function buildDemoBankData(input: DemoBankInput): BankSnapshot {
  const specs = script(input).sort((a, b) => a.date.localeCompare(b.date));
  const running = new Map<string, number>(ACCOUNTS.map((a) => [a.id, a.opening]));
  const pending = new Map<string, number>(ACCOUNTS.map((a) => [a.id, 0]));

  const transactions: BankTransaction[] = specs.map((spec, i) => {
    const id = `TX-${String(i + 1).padStart(4, "0")}`;
    const state = spec.state ?? "completed";
    const legs = spec.legs.map((leg, j) => {
      const amount = round2(leg.amount);
      let balanceAfter: number | undefined;
      if (state === "completed") {
        const next = round2((running.get(leg.account) ?? 0) + amount);
        running.set(leg.account, next);
        balanceAfter = next;
      } else if (state === "pending") {
        pending.set(leg.account, round2((pending.get(leg.account) ?? 0) + amount));
      }
      return {
        legId: `${id}-L${j + 1}`,
        accountId: leg.account,
        counterpartyId: leg.counterpartyId,
        counterpartyType: leg.counterpartyType,
        amount,
        fee: leg.fee ?? 0,
        currency: ACCOUNTS.find((a) => a.id === leg.account)!.currency,
        billAmount: leg.billAmount,
        billCurrency: leg.billCurrency,
        description: leg.description,
        balanceAfter,
      };
    });
    return {
      id,
      type: spec.type,
      state,
      reasonCode: spec.reasonCode,
      reference: spec.reference,
      createdAt: spec.date,
      updatedAt: spec.date,
      completedAt: state === "completed" ? spec.date : undefined,
      scheduledFor: spec.scheduledFor,
      legs,
      category: spec.category,
    };
  });

  const accounts: BankAccount[] = ACCOUNTS.map((a) => ({
    id: a.id,
    name: a.name,
    currency: a.currency,
    openingBalance: a.opening,
    balance: running.get(a.id) ?? a.opening,
    state: "active",
    pendingTotal: pending.get(a.id) ?? 0,
  }));

  return {
    connection: {
      provider: "revolut",
      environment: "demo",
      status: "connected",
      lastSyncAt: DEMO_LAST_SYNC,
      sourceLabel: "Demo dataset (Revolut-shaped)",
    },
    accounts,
    details: DETAILS,
    transactions,
    counterparties: counterparties(input.novemberPayouts),
  };
}
