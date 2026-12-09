/**
 * TOTP MFA — RFC 6238 via otpauth (PRODUCTION-SPEC §4.3). Secrets are
 * stored envelope-encrypted by the caller; this module is pure crypto.
 * Replay protection: a code whose step is ≤ lastUsedStep is rejected.
 */

import { TOTP, Secret } from "otpauth";

const ISSUER = "Valida Management Console";

export function generateTotpSecret(): string {
  return new Secret({ size: 20 }).base32; // 160-bit
}

export function totpAuthUrl(secretBase32: string, accountLabel: string): string {
  const totp = new TOTP({ issuer: ISSUER, label: accountLabel, secret: Secret.fromBase32(secretBase32), digits: 6, period: 30, algorithm: "SHA1" });
  return totp.toString();
}

function totpFor(secretBase32: string): TOTP {
  return new TOTP({ issuer: ISSUER, secret: Secret.fromBase32(secretBase32), digits: 6, period: 30, algorithm: "SHA1" });
}

/** Current step number for a timestamp (ms). */
export function currentStep(nowMs = Date.now()): number {
  return Math.floor(nowMs / 1000 / 30);
}

/**
 * Validate a code with ±1 step tolerance. Returns the matched step, or
 * null. Caller must reject when step <= user.totp.lastUsedStep.
 */
export function validateTotp(secretBase32: string, code: string, nowMs = Date.now()): number | null {
  const clean = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(clean)) return null;
  const totp = totpFor(secretBase32);
  const delta = totp.validate({ token: clean, timestamp: nowMs, window: 1 });
  if (delta === null) return null;
  return currentStep(nowMs) + delta;
}

/** Code for the current step — used by tests and the scripted E2E proof. */
export function generateTotp(secretBase32: string, nowMs = Date.now()): string {
  return totpFor(secretBase32).generate({ timestamp: nowMs });
}
