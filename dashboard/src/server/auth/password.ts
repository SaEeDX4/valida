/** Passwords — Argon2id per PRODUCTION-SPEC §4.2 (OWASP parameters). */

import argon2 from "argon2";
import { readFileSync } from "fs";
import path from "path";

const PARAMS = { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4, hashLength: 32 } as const;

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, PARAMS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

let blocklist: Set<string> | null = null;
function commonPasswords(): Set<string> {
  if (!blocklist) {
    try {
      const raw = readFileSync(path.join(process.cwd(), "src/server/auth/common-passwords.txt"), "utf8");
      blocklist = new Set(raw.split(/\r?\n/).map((s) => s.trim().toLowerCase()).filter(Boolean));
    } catch {
      blocklist = new Set();
    }
  }
  return blocklist;
}

export function passwordPolicyError(password: string): string | null {
  if (password.length < 12) return "Password must be at least 12 characters.";
  if (commonPasswords().has(password.toLowerCase())) return "This password is on the common-password blocklist. Choose another.";
  return null;
}
