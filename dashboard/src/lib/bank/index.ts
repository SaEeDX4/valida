/**
 * Bank adapter factory.
 *
 * The app consumes bank data only through BankDataAdapter. The local build
 * uses DemoBankAdapter over the generated demo snapshot. At go-live the
 * server-side RevolutBankAdapter implements the same interface against
 * https://b2b.revolut.com/api/1.0 with the read-only API key + Ed25519
 * signing (keys live only in server env — see SYNTHESIS-AND-BUILD-SPEC §4
 * and the go-live checklist in V2-REPORT.md). No UI code changes when the
 * adapter is swapped.
 */

import type { BankDataAdapter, BankSnapshot, TxQuery } from "./types";

export * from "./types";
export * from "./logic";
export { buildDemoBankData, DEMO_LAST_SYNC, type DemoBankInput, type PayrollPayoutInput } from "./demo-data";

export class DemoBankAdapter implements BankDataAdapter {
  constructor(private snapshot: BankSnapshot) {}

  async getConnection() {
    return this.snapshot.connection;
  }
  async listAccounts() {
    return this.snapshot.accounts;
  }
  async getBankDetails(accountId: string) {
    const d = this.snapshot.details[accountId];
    if (!d) throw new Error(`No bank details for account ${accountId}`);
    return d;
  }
  async listTransactions(query: TxQuery = {}) {
    return this.snapshot.transactions.filter((t) => {
      if (query.accountId && !t.legs.some((l) => l.accountId === query.accountId)) return false;
      if (query.type && t.type !== query.type) return false;
      if (query.state && t.state !== query.state) return false;
      const day = t.createdAt.slice(0, 10);
      if (query.from && day < query.from) return false;
      if (query.to && day > query.to) return false;
      return true;
    });
  }
  async listCounterparties() {
    return this.snapshot.counterparties;
  }
}

export function createDemoAdapter(snapshot: BankSnapshot): BankDataAdapter {
  return new DemoBankAdapter(snapshot);
}
