/**
 * Bank module — data contract shaped 1:1 on the Revolut Business API
 * (see agent-revolut-api.md). The UI never talks to Revolut directly; it
 * consumes a BankDataAdapter. Production wires a server-side adapter that
 * signs requests with the API key + Ed25519 pair (read-only key); the local
 * build wires the demo adapter (demo-data.ts) behind the same interface.
 */

export type BankTxType =
  | "transfer" | "card_payment" | "card_refund" | "exchange" | "topup"
  | "fee" | "refund" | "tax" | "atm" | "card_credit";

export type BankTxState =
  | "created" | "pending" | "completed" | "declined" | "failed" | "reverted";

export interface BankConnection {
  provider: "revolut";
  /** "demo" in the local build — labelled as such everywhere it matters. */
  environment: "demo" | "sandbox" | "production";
  status: "connected" | "syncing" | "stale" | "auth-expired" | "error" | "not-connected";
  /** ISO timestamp of the last successful sync. */
  lastSyncAt: string;
  /** Human label of the sync source, e.g. "Demo dataset" / "Revolut Business API". */
  sourceLabel: string;
}

export interface BankAccount {
  id: string; // Revolut account UUID shape in production; ACC-* in demo
  name: string; // account label, e.g. "Main operating"
  currency: string; // ISO 4217
  /** Current balance — in production this is the balance on the API account object. */
  balance: number;
  /** Balance at the start of the dataset window (demo bookkeeping; the
   *  balance law test asserts opening + Σ legs = balance). */
  openingBalance: number;
  state: "active" | "closed";
  /** Sum of pending (not yet completed) legs on this account, signed. */
  pendingTotal: number;
}

export interface BankDetails {
  accountId: string;
  iban?: string;
  bic?: string;
  accountNo?: string;
  sortCode?: string;
  routingNumber?: string;
  beneficiary: string;
  beneficiaryAddress?: string;
  bankCountry: string;
  schemes: string[];
  estimatedTime?: string;
}

export interface BankCounterparty {
  id: string;
  name: string;
  profileType: "personal" | "company";
  country: string;
  state: "created" | "active";
  /** IBAN of the counterparty's external account, when known. */
  iban?: string;
}

export interface BankLeg {
  legId: string;
  accountId: string;
  counterpartyId?: string;
  counterpartyType?: "self" | "revolut" | "external";
  /** Signed amount in the leg account's currency: negative = money out. */
  amount: number;
  /** Fee charged on this leg (same currency), 0 when none. */
  fee: number;
  currency: string;
  /** Cross-currency billing view (the other side of an FX leg). */
  billAmount?: number;
  billCurrency?: string;
  description: string;
  /** Running balance on the leg's account after this leg (completed legs only). */
  balanceAfter?: number;
}

export interface BankTransaction {
  id: string;
  type: BankTxType;
  /** Idempotency key echoed by the API — payroll payments use the payroll
   *  payment ID here in Mode B; Mode A matches on reference + amount. */
  requestId?: string;
  state: BankTxState;
  reasonCode?: string;
  reference?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  scheduledFor?: string;
  relatedTransactionId?: string;
  legs: BankLeg[];
  /** Dashboard-side categorisation (accounting metadata in the API). */
  category: string;
  /** Dashboard-side manual reconciliation override: the payroll payment
   *  reference this transaction was manually matched to. */
  manualMatchRef?: string;
}

export interface TxQuery {
  from?: string; // ISO date/datetime
  to?: string;
  accountId?: string;
  type?: BankTxType;
  state?: BankTxState;
}

/** The adapter contract — mirrors the read endpoints of the Business API. */
export interface BankDataAdapter {
  getConnection(): Promise<BankConnection>;
  listAccounts(): Promise<BankAccount[]>;
  getBankDetails(accountId: string): Promise<BankDetails>;
  listTransactions(query?: TxQuery): Promise<BankTransaction[]>;
  listCounterparties(): Promise<BankCounterparty[]>;
}

/** Everything the bank page needs, as one snapshot. */
export interface BankSnapshot {
  connection: BankConnection;
  accounts: BankAccount[];
  details: Record<string, BankDetails>;
  transactions: BankTransaction[];
  counterparties: BankCounterparty[];
}
