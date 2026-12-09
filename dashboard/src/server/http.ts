/** Shared route-handler plumbing: auth + CSRF + JSON error shape. */

import { randomBytes, createHash } from "crypto";
import { getDb } from "./db";
import {
  HttpError, clientIp, handle, requireAuth, requireCsrf, requireMfaPending, userAgent,
  type Principal,
} from "./auth/guard";
import { ABSOLUTE_MS } from "./auth/sessions";
import type { UserDoc } from "./auth/service";
import { sessionCookieHeader } from "./auth/guard";

export { handle, HttpError, clientIp, userAgent };
export type { Principal };

export function json(data: unknown, status = 200, cookieToken?: string): Response {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cookieToken) headers["Set-Cookie"] = sessionCookieHeader(cookieToken, ABSOLUTE_MS / 1000);
  return new Response(JSON.stringify(data), { status, headers });
}

/** Full-session principal + CSRF check for a mutation. */
export async function mutationPrincipal(req: Request): Promise<Principal> {
  const p = await requireAuth(req, { mfa: true });
  await requireCsrf(req, p.session);
  return p;
}

/** MFA-pending principal + CSRF (for the MFA endpoints themselves). */
export async function pendingPrincipal(req: Request, csrf = true): Promise<Principal> {
  const p = await requireMfaPending(req);
  if (csrf) await requireCsrf(req, p.session);
  return p;
}

export async function fullPrincipal(req: Request): Promise<Principal> {
  return requireAuth(req, { mfa: true });
}

/** Issue (or reuse) the session's CSRF token; returns the raw token once. */
export async function issueCsrfToken(p: Principal): Promise<string> {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  await db.collection("sessions").updateOne({ tokenHash: p.session.tokenHash }, { $set: { csrfTokenHash: hash } });
  return token;
}

export async function getUserDoc(userId: string) {
  const db = await getDb();
  return db.collection<UserDoc>("users").findOne({ _id: userId });
}
