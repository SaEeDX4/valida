/**
 * Route guards (PRODUCTION-SPEC §4.5, layer 2+3): every API handler calls
 * these first. The principal is the only identity repositories accept.
 */

import { createHash } from "crypto";
import type { Db } from "mongodb";
import { getDb } from "../db";
import { sessionCookieName } from "../config";
import { resolveSession, type SessionDoc } from "./sessions";
import { can, type Capability, type ServerRole } from "./roles";

export interface Principal {
  userId: string;
  email: string;
  displayName: string;
  title: string;
  role: ServerRole;
  employeeId: string | null;
  session: SessionDoc;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function cookieToken(req: Request): string | null {
  const header = req.headers.get("cookie") ?? "";
  const name = sessionCookieName();
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

export interface UserDocShape {
  _id: string;
  email: string;
  displayName: string;
  title?: string;
  role: ServerRole;
  employeeId: string | null;
  status: string;
}

export async function requireAuth(req: Request, opts: { mfa?: boolean } = {}, db?: Db): Promise<Principal> {
  const database = db ?? (await getDb());
  const token = cookieToken(req);
  const check = await resolveSession(token, database);
  if (!check.ok) throw new HttpError(401, "Not signed in.");
  const user = await database.collection<UserDocShape>("users").findOne({ _id: check.session.userId });
  if (!user) throw new HttpError(401, "Not signed in.");
  if (user.status === "suspended" || user.status === "disabled") throw new HttpError(403, "This account is not active.");
  const needMfa = opts.mfa ?? true;
  if (needMfa && !check.session.mfaVerifiedAt) throw new HttpError(401, "MFA verification required.");
  return {
    userId: user._id,
    email: user.email,
    displayName: user.displayName,
    title: user.title ?? "",
    role: user.role,
    employeeId: user.employeeId,
    session: check.session,
  };
}

/** MFA-pending sessions may only reach the MFA endpoints. */
export async function requireMfaPending(req: Request, db?: Db): Promise<Principal> {
  return requireAuth(req, { mfa: false }, db);
}

export function requireCapability(p: Principal, cap: Capability): void {
  if (!can(p.role, cap)) throw new HttpError(403, "Your role does not allow this action.");
}

export function requireRole(p: Principal, roles: ServerRole[]): void {
  if (!roles.includes(p.role)) throw new HttpError(403, "Your role does not allow this action.");
}

/** CSRF synchroniser token check (PRODUCTION-SPEC §4.4) for mutations. */
export async function requireCsrf(req: Request, session: SessionDoc, db?: Db): Promise<void> {
  const provided = req.headers.get("x-csrf-token");
  if (!provided) throw new HttpError(403, "Missing CSRF token.");
  const hash = createHash("sha256").update(provided).digest("hex");
  if (!session.csrfTokenHash || hash !== session.csrfTokenHash) throw new HttpError(403, "Invalid CSRF token.");
  void db;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export function userAgent(req: Request): string {
  return req.headers.get("user-agent") ?? "";
}

/** Standard handler wrapper: JSON errors, no stack traces (§9 Phase 0). */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof HttpError) {
      return Response.json({ error: e.message }, { status: e.status });
    }
    console.error("API error:", e);
    return Response.json({ error: "Internal error." }, { status: 500 });
  }
}

export function sessionCookieHeader(token: string, maxAgeSec: number): string {
  const secure = process.env.DASHBOARD_PUBLIC_URL?.startsWith("https://") ? "; Secure" : "";
  return `${sessionCookieName()}=${encodeURIComponent(token)}; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}`;
}

export function clearCookieHeader(): string {
  const secure = process.env.DASHBOARD_PUBLIC_URL?.startsWith("https://") ? "; Secure" : "";
  return `${sessionCookieName()}=; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=0`;
}
