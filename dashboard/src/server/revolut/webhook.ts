/**
 * Revolut webhook receiver pipeline (PRODUCTION-SPEC §7.3):
 * raw-body HMAC-SHA256 verification (5-minute tolerance), idempotency via
 * the unique bank_webhook_events index, fast 200, async processing.
 * Forged signatures are rejected with an audit event and never processed.
 */

import { createHash, createHmac, timingSafeEqual } from "crypto";
import type { Db } from "mongodb";
import { appendAudit } from "../audit";
import { getBankSnapshot, setConnection, writeBankCache } from "../repo/bank";
import { mapTransaction } from "./adapter";
import type { RevolutTransaction } from "./client";

export function webhookSignatureValid(secret: string, timestamp: string, rawBody: string, signatureHeader: string | null): boolean {
  if (!signatureHeader || !timestamp) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > 5 * 60_000) return false;
  const expected = createHmac("sha256", secret).update(`v1.${timestamp}.${rawBody}`).digest("hex");
  const candidates = signatureHeader.split(",").map((s) => s.trim().replace(/^v1=/, ""));
  return candidates.some((c) => {
    try {
      const a = Buffer.from(c, "hex");
      const b = Buffer.from(expected, "hex");
      return a.length === b.length && timingSafeEqual(a, b);
    } catch {
      return false;
    }
  });
}

export interface WebhookOutcome {
  status: number;
  duplicate?: boolean;
  processed?: boolean;
}

interface WebhookPayload {
  event: string;
  timestamp?: string;
  data?: RevolutTransaction & { id: string; state?: string };
}

export async function handleRevolutWebhook(db: Db, rawBody: string, headers: { signature: string | null; timestamp: string | null }): Promise<WebhookOutcome> {
  const secret = process.env.REVOLUT_WEBHOOK_SECRET;
  if (!secret) return { status: 503 };
  if (!webhookSignatureValid(secret, headers.timestamp ?? "", rawBody, headers.signature)) {
    await appendAudit(
      { actorLabel: "System", action: "BANK_WEBHOOK_REJECTED", entityType: "bank_webhook", detail: "Revolut webhook rejected: signature verification failed or timestamp outside tolerance." },
      db,
    );
    return { status: 401 };
  }
  let payload: WebhookPayload;
  try {
    payload = JSON.parse(rawBody) as WebhookPayload;
  } catch {
    return { status: 400 };
  }
  const payloadHash = createHash("sha256").update(rawBody).digest("hex");
  const eventType = payload.event ?? "unknown";
  const objectId = payload.data?.id ?? "";
  // Idempotency: the unique index on (eventType, revolutObjectId, payloadHash)
  // makes a duplicate delivery collide — acknowledge without reprocessing.
  try {
    await db.collection("bank_webhook_events").insertOne({
      webhookId: "primary",
      eventType,
      revolutObjectId: objectId,
      requestId: payload.data?.request_id ?? null,
      payloadHash,
      signatureValid: true,
      payload: payload.data ?? null,
      receivedAt: new Date(),
      processedAt: null,
      processError: null,
    });
  } catch (e) {
    if ((e as { code?: number }).code === 11000) return { status: 200, duplicate: true };
    throw e;
  }
  await setConnection(db, { lastWebhookAt: new Date() });
  // Process: upsert the transaction into the cache.
  try {
    if (payload.data && (eventType === "TransactionCreated" || eventType === "TransactionStateChanged")) {
      const tx = mapTransaction(payload.data);
      const snapshot = await getBankSnapshot(db);
      const existingMeta = snapshot.transactions.find((t) => t.id === tx.id);
      if (existingMeta) {
        tx.category = existingMeta.category;
        tx.manualMatchRef = existingMeta.manualMatchRef;
      }
      snapshot.transactions = [tx, ...snapshot.transactions.filter((t) => t.id !== tx.id)];
      await writeBankCache(db, snapshot);
    }
    await db.collection("bank_webhook_events").updateOne(
      { eventType, revolutObjectId: objectId, payloadHash },
      { $set: { processedAt: new Date() } },
    );
    await appendAudit(
      { actorLabel: "System", action: "BANK_WEBHOOK", entityType: "bank_transaction", entityId: objectId, detail: `Revolut webhook ${eventType} for ${objectId} processed.` },
      db,
    );
    return { status: 200, processed: true };
  } catch (e) {
    await db.collection("bank_webhook_events").updateOne(
      { eventType, revolutObjectId: objectId, payloadHash },
      { $set: { processError: e instanceof Error ? e.message : String(e) } },
    );
    return { status: 200, processed: false };
  }
}
