import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHmac } from "crypto";
import type { Db } from "mongodb";
import { startTestDb } from "../testdb";
import { handleRevolutWebhook, webhookSignatureValid } from "./webhook";

/**
 * Webhook receiver tests (PRODUCTION-SPEC §7.4): HMAC over the raw body,
 * 5-minute tolerance, idempotent storage. Payloads are fabricated
 * sandbox-shaped fixtures — no real Revolut data.
 */
const SECRET = "test-webhook-secret-not-a-credential";
const BODY = JSON.stringify({
  event: "TransactionCreated",
  timestamp: "2026-12-08T10:00:00.000Z",
  data: {
    id: "fixture-tx-0001",
    type: "card_payment",
    state: "completed",
    request_id: "fixture-req-1",
    created_at: "2026-12-08T10:00:00.000Z",
    updated_at: "2026-12-08T10:00:00.000Z",
    legs: [{ leg_id: "fixture-leg-1", account_id: "fixture-acc-1", amount: -1200, currency: "EUR", description: "Fixture payment" }],
  },
});

function sign(secret: string, ts: string, body: string): string {
  return `v1=${createHmac("sha256", secret).update(`v1.${ts}.${body}`).digest("hex")}`;
}

let db: Db;
let stop: () => Promise<void>;

beforeAll(async () => {
  process.env.REVOLUT_WEBHOOK_SECRET = SECRET;
  ({ db, stop } = await startTestDb());
}, 120_000);

afterAll(async () => { await stop(); });

describe("webhookSignatureValid", () => {
  it("accepts a correctly signed, fresh delivery", () => {
    const ts = String(Date.now());
    expect(webhookSignatureValid(SECRET, ts, BODY, sign(SECRET, ts, BODY))).toBe(true);
  });

  it("rejects a forged signature", () => {
    const ts = String(Date.now());
    expect(webhookSignatureValid(SECRET, ts, BODY, sign("attacker-secret", ts, BODY))).toBe(false);
  });

  it("rejects a stale timestamp even with a valid signature", () => {
    const ts = String(Date.now() - 10 * 60_000);
    expect(webhookSignatureValid(SECRET, ts, BODY, sign(SECRET, ts, BODY))).toBe(false);
  });

  it("rejects a tampered body", () => {
    const ts = String(Date.now());
    expect(webhookSignatureValid(SECRET, ts, BODY.replace("1200", "9999"), sign(SECRET, ts, BODY))).toBe(false);
  });
});

describe("handleRevolutWebhook", () => {
  it("rejects a forgery with 401 and writes a BANK_WEBHOOK_REJECTED audit entry", async () => {
    const ts = String(Date.now());
    const out = await handleRevolutWebhook(db, BODY, { signature: sign("nope", ts, BODY), timestamp: ts });
    expect(out.status).toBe(401);
    const audit = await db.collection("audit_log").findOne({ action: "BANK_WEBHOOK_REJECTED" });
    expect(audit).not.toBeNull();
  });

  it("stores a valid delivery once — a duplicate delivery is idempotent", async () => {
    const ts = String(Date.now());
    const headers = { signature: sign(SECRET, ts, BODY), timestamp: ts };
    const first = await handleRevolutWebhook(db, BODY, headers);
    expect(first.status).toBe(200);
    const second = await handleRevolutWebhook(db, BODY, headers);
    expect(second.status).toBe(200);
    expect(second.duplicate).toBe(true);
    const events = await db.collection("bank_webhook_events").countDocuments({});
    expect(events).toBe(1);
    const tx = await db.collection("bank_transactions").findOne({ _id: "fixture-tx-0001" as never });
    expect(tx).not.toBeNull();
  });
});
