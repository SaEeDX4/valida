/**
 * Money at the persistence boundary (PRODUCTION-SPEC §3): stored as
 * Decimal128 EUR, never binary float. The payroll engine works in
 * cent-rounded numbers; conversion happens only in repositories.
 */

import { Decimal128 } from "mongodb";

export function dec(n: number): Decimal128 {
  return Decimal128.fromString(n.toFixed(2));
}

export function num(d: Decimal128 | number | null | undefined): number {
  if (d === null || d === undefined) return 0;
  if (typeof d === "number") return d;
  return Number(d.toString());
}

/** Convert the known money fields of a stored object back to numbers. */
export function moneyOut<T extends Record<string, unknown>>(obj: T, fields: string[]): T {
  const out: Record<string, unknown> = { ...obj };
  for (const f of fields) {
    const v = out[f];
    if (v instanceof Decimal128) out[f] = num(v);
  }
  return out as T;
}

export function moneyIn<T extends Record<string, unknown>>(obj: T, fields: string[]): T {
  const out: Record<string, unknown> = { ...obj };
  for (const f of fields) {
    const v = out[f];
    if (typeof v === "number") out[f] = dec(v);
  }
  return out as T;
}
