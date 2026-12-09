/**
 * Revolut Business API client (read-only usage; PRODUCTION-SPEC §7).
 * API key + Ed25519 signing. Secrets come from env only. The transport
 * honours REVOLUT_EGRESS_PROXY via an optional undici dispatcher hook
 * point (unset at launch, §7.5) — implemented as a fetch seam so tests can
 * inject recorded fixtures without network access.
 */

import { signRequest } from "./signing";

export interface RevolutConfig {
  apiKey: string;
  privateKeyPem: string;
  environment: "sandbox" | "production";
  fetchFn?: typeof fetch;
}

export function revolutConfigFromEnv(): RevolutConfig | null {
  const apiKey = process.env.REVOLUT_API_KEY;
  const privateKeyPem = process.env.REVOLUT_SIGNING_PRIVATE_KEY;
  if (!apiKey || !privateKeyPem) return null;
  return {
    apiKey,
    privateKeyPem: privateKeyPem.replace(/\\n/g, "\n"),
    environment: process.env.REVOLUT_ENV === "production" ? "production" : "sandbox",
  };
}

export function baseUrl(environment: "sandbox" | "production"): string {
  return environment === "production" ? "https://b2b.revolut.com" : "https://sandbox-b2b.revolut.com";
}

export class RevolutApiError extends Error {
  constructor(public status: number, public body: string, public requestId: string | null) {
    super(`Revolut API ${status}: ${body.slice(0, 200)}`);
  }
}

export class RevolutClient {
  constructor(private cfg: RevolutConfig) {}

  async request<T>(method: string, path: string, query = "", bodyObj?: unknown): Promise<T> {
    const body = bodyObj !== undefined ? JSON.stringify(bodyObj) : "";
    const timestamp = Date.now().toString();
    // The signed message carries the raw query string WITHOUT the "?" —
    // that is what Revolut's published vectors sign (see signing.test.ts);
    // the "?" is added only to the request URL below.
    const signature = signRequest(this.cfg.privateKeyPem, timestamp, method, path, query, body);
    const fetchFn = this.cfg.fetchFn ?? fetch;
    const url = `${baseUrl(this.cfg.environment)}${path}${query ? `?${query}` : ""}`;
    const res = await fetchFn(url, {
      method,
      headers: {
        Authorization: `Bearer ${this.cfg.apiKey}`,
        "Revolut-Api-Timestamp": timestamp,
        "Revolut-Api-Signature": signature,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body } : {}),
    });
    const text = await res.text();
    if (!res.ok) throw new RevolutApiError(res.status, text, res.headers.get("request-id"));
    return (text ? JSON.parse(text) : null) as T;
  }

  listAccounts(): Promise<RevolutAccount[]> {
    return this.request<RevolutAccount[]>("GET", "/api/1.0/accounts");
  }
  getBankDetails(accountId: string): Promise<RevolutBankDetails[]> {
    return this.request<RevolutBankDetails[]>("GET", `/api/1.0/accounts/${accountId}/bank-details`);
  }
  listTransactions(query = "count=1000"): Promise<RevolutTransaction[]> {
    return this.request<RevolutTransaction[]>("GET", "/api/1.0/transactions", query);
  }
  listCounterparties(): Promise<RevolutCounterparty[]> {
    return this.request<RevolutCounterparty[]>("GET", "/api/1.0/counterparties");
  }
  listFailedWebhookEvents(webhookId: string): Promise<unknown[]> {
    return this.request<unknown[]>("GET", `/api/2.0/webhooks/${webhookId}/failed-events`);
  }
}

/* ------------------------- Revolut payload shapes ------------------------- */

export interface RevolutAccount {
  id: string;
  name: string;
  currency: string;
  balance: number;
  state: string;
  public: boolean;
  created_at: string;
  updated_at: string;
  type?: string;
}

export interface RevolutBankDetails {
  iban?: string;
  bic?: string;
  account_no?: string;
  sort_code?: string;
  routing_number?: string;
  beneficiary?: string;
  beneficiary_address?: string;
  bank_country?: string;
  pooled?: boolean;
  unique_reference?: string;
  schemes?: string[];
  estimated_time?: { unit: string; min: number; max: number };
}

export interface RevolutLeg {
  leg_id: string;
  account_id: string;
  counterparty?: { id?: string; account_id?: string; account_type?: string };
  amount: number;
  fee?: number;
  currency: string;
  bill_amount?: number;
  bill_currency?: string;
  description?: string;
  balance?: number;
}

export interface RevolutTransaction {
  id: string;
  type: string;
  request_id?: string;
  state: string;
  reason_code?: string;
  reference?: string;
  related_transaction_id?: string;
  scheduled_for?: string;
  created_at: string;
  updated_at: string;
  completed_at?: string;
  legs: RevolutLeg[];
}

export interface RevolutCounterparty {
  id: string;
  name: string;
  profile_type: string;
  country?: string;
  state: string;
  revtag?: string;
  accounts?: { id: string; type?: string; iban?: string; account_no?: string; sort_code?: string; bic?: string; currency?: string }[];
}
