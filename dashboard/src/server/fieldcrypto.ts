/**
 * Application-level envelope encryption for the small field set whose
 * leakage is independently harmful (PRODUCTION-SPEC §6.2): AES-256-GCM,
 * per-value random IV, stored as v1:<keyId>:<iv>:<tag>:<ciphertext>
 * (base64url parts). The data key lives only in env.
 */

import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

const KEY_ID = "v1";

function dataKey(which: "current" | "previous" = "current"): Buffer {
  const raw = which === "current" ? process.env.FIELD_ENCRYPTION_KEY : process.env.FIELD_ENCRYPTION_KEY_PREVIOUS;
  if (!raw) throw new Error(`FIELD_ENCRYPTION_KEY${which === "previous" ? "_PREVIOUS" : ""} is not configured.`);
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("FIELD_ENCRYPTION_KEY must be 32 bytes, base64-encoded.");
  return key;
}

/** Test/dev helper: ensure a key exists (generates an ephemeral one only
 *  when explicitly allowed — never in APP_ENV=production). */
export function ensureFieldKeyForLocalUse(): void {
  if (!process.env.FIELD_ENCRYPTION_KEY) {
    if (process.env.APP_ENV === "production") throw new Error("FIELD_ENCRYPTION_KEY missing in production.");
    process.env.FIELD_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  }
}

export function encryptField(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", dataKey(), iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const enc = (b: Buffer) => b.toString("base64url");
  return `${KEY_ID}:${KEY_ID}:${enc(iv)}:${enc(tag)}:${enc(ct)}`;
}

export function decryptField(stored: string): string {
  const parts = stored.split(":");
  if (parts.length !== 5 || parts[0] !== "v1") throw new Error("Unrecognised encrypted field format.");
  const [, , ivB, tagB, ctB] = parts;
  const dec = (s: string) => Buffer.from(s, "base64url");
  for (const which of ["current", "previous"] as const) {
    try {
      const decipher = createDecipheriv("aes-256-gcm", dataKey(which), dec(ivB));
      decipher.setAuthTag(dec(tagB));
      return Buffer.concat([decipher.update(dec(ctB)), decipher.final()]).toString("utf8");
    } catch {
      if (which === "previous") throw new Error("Field decryption failed (wrong key?).");
    }
  }
  throw new Error("Field decryption failed.");
}

export function isEncryptedField(v: unknown): v is string {
  return typeof v === "string" && v.startsWith("v1:v1:");
}

/** LT•• •••• 1001 — the only IBAN rendering outside audited detail views. */
export function maskIban(iban: string): string {
  const clean = iban.replace(/\s+/g, "");
  if (clean.length < 4) return "••••";
  return `${clean.slice(0, 2)}•• •••• ${clean.slice(-4)}`;
}
