/**
 * Server-side sessions (PRODUCTION-SPEC §4.4): opaque 32-byte tokens,
 * only SHA-256(token) stored; idle 30 min, absolute 12 h; rotation on
 * privilege transitions; per-device list + revoke.
 */

import { createHash, randomBytes } from "crypto";
import type { Db } from "mongodb";
import { getDb } from "../db";

export const IDLE_MS = 30 * 60_000;
export const ABSOLUTE_MS = 12 * 3600_000;

export interface SessionDoc {
  _id: string; // tokenHash
  tokenHash: string;
  userId: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  rotatedFrom: string | null;
  ip: string;
  userAgent: string;
  deviceLabel: string;
  mfaVerifiedAt: Date | null;
  csrfTokenHash: string | null;
  revokedAt: Date | null;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function deviceLabelFromUA(ua: string): string {
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Linux/.test(ua) ? "Linux" : "Unknown OS";
  return `${browser} on ${os}`;
}

export async function createSession(
  userId: string,
  opts: { ip: string; userAgent: string; mfaVerifiedAt?: Date | null; rotatedFrom?: string | null },
  db?: Db,
): Promise<{ token: string; doc: SessionDoc }> {
  const database = db ?? (await getDb());
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const now = new Date();
  const doc: SessionDoc = {
    _id: tokenHash,
    tokenHash,
    userId,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + ABSOLUTE_MS),
    rotatedFrom: opts.rotatedFrom ?? null,
    ip: opts.ip,
    userAgent: opts.userAgent,
    deviceLabel: deviceLabelFromUA(opts.userAgent),
    mfaVerifiedAt: opts.mfaVerifiedAt ?? null,
    csrfTokenHash: null,
    revokedAt: null,
  };
  await database.collection<SessionDoc>("sessions").insertOne(doc);
  return { token, doc };
}

export type SessionCheck =
  | { ok: true; session: SessionDoc }
  | { ok: false; reason: "missing" | "revoked" | "expired" | "idle" };

export async function resolveSession(token: string | null, db?: Db): Promise<SessionCheck> {
  if (!token) return { ok: false, reason: "missing" };
  const database = db ?? (await getDb());
  const session = (await database.collection("sessions").findOne({ tokenHash: hashToken(token) })) as SessionDoc | null;
  if (!session) return { ok: false, reason: "missing" };
  if (session.revokedAt) return { ok: false, reason: "revoked" };
  const now = Date.now();
  if (session.expiresAt.getTime() <= now) return { ok: false, reason: "expired" };
  if (now - session.lastSeenAt.getTime() > IDLE_MS) return { ok: false, reason: "idle" };
  // Sliding idle window — throttled write (max 1/min).
  if (now - session.lastSeenAt.getTime() > 60_000) {
    await database.collection("sessions").updateOne({ tokenHash: session.tokenHash }, { $set: { lastSeenAt: new Date() } });
    session.lastSeenAt = new Date();
  }
  return { ok: true, session };
}

export async function revokeSession(tokenHash: string, db?: Db): Promise<void> {
  const database = db ?? (await getDb());
  await database.collection("sessions").updateOne({ tokenHash }, { $set: { revokedAt: new Date() } });
}

export async function revokeAllUserSessions(userId: string, exceptTokenHash?: string, db?: Db): Promise<void> {
  const database = db ?? (await getDb());
  const filter: Record<string, unknown> = { userId, revokedAt: null };
  if (exceptTokenHash) filter.tokenHash = { $ne: exceptTokenHash };
  await database.collection("sessions").updateMany(filter, { $set: { revokedAt: new Date() } });
}

/** Rotate: revoke the old session and issue a new token chained to it. */
export async function rotateSession(old: SessionDoc, db?: Db): Promise<{ token: string; doc: SessionDoc }> {
  const database = db ?? (await getDb());
  await revokeSession(old.tokenHash, database);
  return createSession(
    old.userId,
    { ip: old.ip, userAgent: old.userAgent, mfaVerifiedAt: old.mfaVerifiedAt, rotatedFrom: old.tokenHash },
    database,
  );
}
