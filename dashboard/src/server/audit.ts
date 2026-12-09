/**
 * Append-only, hash-chained audit log (PRODUCTION-SPEC §3.4).
 * hash = SHA-256(prevHash ‖ canonical(document)). No update/delete path
 * exists in this module — by design there is no other writer.
 */

import { createHash } from "crypto";
import type { Db, ObjectId } from "mongodb";
import { getDb } from "./db";

export interface AuditInput {
  actorUserId?: ObjectId | string | null;
  actorLabel: string;
  action: string;
  entityType?: string;
  entityId?: string;
  detail: string;
  detailData?: Record<string, unknown>;
  ip?: string;
}

function canonical(doc: Record<string, unknown>): string {
  const keys = Object.keys(doc).sort();
  return keys.map((k) => `${k}=${JSON.stringify(doc[k])}`).join("‖");
}

export async function appendAudit(input: AuditInput, db?: Db): Promise<{ seq: number; hash: string }> {
  const database = db ?? (await getDb());
  const counter = await database
    .collection("counters")
    .findOneAndUpdate({ _id: "audit_seq" as never }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after" });
  const seq = (counter as unknown as { value: number }).value;
  const last = await database.collection("audit_log").findOne({}, { sort: { seq: -1 }, projection: { hash: 1 } });
  const prevHash = (last?.hash as string) ?? "GENESIS";
  const at = new Date();
  const base: Record<string, unknown> = {
    seq,
    at,
    actorUserId: input.actorUserId ?? null,
    actorLabel: input.actorLabel,
    action: input.action,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    detail: input.detail,
    detailData: input.detailData ?? null,
    ip: input.ip ?? null,
    prevHash,
  };
  const hash = createHash("sha256").update(prevHash + "‖" + canonical(base)).digest("hex");
  await database.collection("audit_log").insertOne({ ...base, hash });
  return { seq, hash };
}

/** Recompute the whole chain; returns the first broken seq, or null. */
export async function verifyAuditChain(db?: Db): Promise<{ ok: boolean; brokenAt?: number; count: number }> {
  const database = db ?? (await getDb());
  const entries = await database.collection("audit_log").find({}).sort({ seq: 1 }).toArray();
  let prevHash = "GENESIS";
  for (const e of entries) {
    const { hash, _id, ...rest } = e as unknown as Record<string, unknown> & { hash: string };
    void _id;
    const base: Record<string, unknown> = { ...rest, prevHash };
    // Rebuild exactly the fields appendAudit hashed (driver returns Dates —
    // JSON.stringify renders them as ISO strings, as at write time).
    const recomputed = createHash("sha256").update(prevHash + "‖" + canonical(base)).digest("hex");
    if (recomputed !== hash || e.prevHash !== prevHash) {
      return { ok: false, brokenAt: e.seq as number, count: entries.length };
    }
    prevHash = hash;
  }
  return { ok: true, count: entries.length };
}
