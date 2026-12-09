/**
 * Authentication service (PRODUCTION-SPEC §4): invite-only accounts,
 * Argon2id passwords, mandatory TOTP enrolment, lockout/rate limits
 * computed from login_attempts, recovery codes, admin resets.
 * Route handlers are thin wrappers over these functions; tests exercise
 * the same code paths.
 */

import { createHash, randomBytes } from "crypto";
import type { Db } from "mongodb";
import { getDb } from "../db";
import { appendAudit } from "../audit";
import { decryptField, encryptField } from "../fieldcrypto";
import { hashPassword, passwordPolicyError, verifyPassword } from "./password";
import { generateTotpSecret, totpAuthUrl, validateTotp } from "./totp";
import { createSession, revokeAllUserSessions, rotateSession, type SessionDoc } from "./sessions";
import { HttpError } from "./guard";
import type { ServerRole } from "./roles";
import { publicUrl } from "../config";
import { sendInviteEmail } from "../mailer";

export interface UserDoc {
  _id: string;
  email: string;
  displayName: string;
  title: string;
  role: ServerRole;
  employeeId: string | null;
  passwordHash: string | null;
  passwordChangedAt: Date | null;
  totp: { secretEnc: string; confirmedAt: Date | null; lastUsedStep: number } | null;
  recoveryCodes: { hash: string; usedAt: Date | null }[];
  status: "invited" | "active" | "suspended" | "disabled";
  failedLoginCount: number;
  lockedUntil: Date | null;
  lockoutLevel: number;
  lastLockoutAt: Date | null;
  lastLoginAt: Date | null;
  lastLoginIp: string | null;
  readNotificationIds: string[];
  bankViews: { id: string; name: string; filters: Record<string, unknown> }[];
  createdAt: Date;
  updatedAt: Date;
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const GENERIC = "Invalid credentials or code.";

async function recordAttempt(db: Db, email: string, ip: string, success: boolean, reason: string): Promise<void> {
  await db.collection("login_attempts").insertOne({ email, ip, success, reason, at: new Date() });
}

async function recentFailures(db: Db, filter: Record<string, unknown>, minutes: number): Promise<number> {
  const since = new Date(Date.now() - minutes * 60_000);
  return db.collection("login_attempts").countDocuments({ ...filter, success: false, at: { $gte: since } });
}

/* --------------------------------- invites -------------------------------- */

export async function createInvite(
  actor: { userId: string; displayName: string },
  input: { email: string; role: ServerRole; employeeId?: string | null; displayName?: string; title?: string },
  db?: Db,
): Promise<{ inviteId: string; token: string; acceptUrl: string; emailSent: boolean }> {
  const database = db ?? (await getDb());
  const email = input.email.trim().toLowerCase();
  const existing = await database.collection<UserDoc>("users").findOne({ email });
  if (existing) throw new HttpError(409, "An account with this email already exists.");
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const invite = {
    email,
    role: input.role,
    employeeId: input.employeeId ?? null,
    displayName: input.displayName ?? "",
    title: input.title ?? "",
    tokenHash: sha256(token),
    invitedBy: actor.userId,
    expiresAt: new Date(now.getTime() + 72 * 3600_000),
    acceptedAt: null as Date | null,
    revokedAt: null as Date | null,
    createdAt: now,
  };
  const res = await database.collection("invites").insertOne(invite);
  const acceptUrl = `${publicUrl()}/accept-invite?t=${token}`;
  const { sent } = await sendInviteEmail(email, acceptUrl).catch(() => ({ sent: false }));
  await appendAudit(
    { actorUserId: actor.userId, actorLabel: actor.displayName, action: "USER_INVITED", entityType: "user", entityId: email, detail: `Invited ${email} as ${input.role}${input.employeeId ? ` (linked to ${input.employeeId})` : ""}.` },
    database,
  );
  return { inviteId: res.insertedId.toString(), token, acceptUrl, emailSent: sent };
}

export interface AcceptInviteResult {
  userId: string;
  sessionToken: string;
  totpSecret: string;
  totpAuthUrl: string;
  recoveryCodes: string[];
}

export async function acceptInvite(token: string, password: string, ctx: { ip: string; userAgent: string }, db?: Db): Promise<AcceptInviteResult> {
  const database = db ?? (await getDb());
  const policyError = passwordPolicyError(password);
  if (policyError) throw new HttpError(400, policyError);
  const invite = await database.collection("invites").findOne({ tokenHash: sha256(token) });
  if (!invite || invite.revokedAt || invite.acceptedAt || (invite.expiresAt as Date).getTime() < Date.now()) {
    throw new HttpError(400, "This invitation is invalid, expired or already used.");
  }
  const attempts = await recentFailures(database, { email: invite.email as string }, 60);
  if (attempts > 50) throw new HttpError(429, "Too many attempts. Try again later.");
  const userId = `USR-${randomBytes(4).toString("hex").toUpperCase()}`;
  const secret = generateTotpSecret();
  const recoveryCodes = Array.from({ length: 10 }, () => String(randomBytes(4).readUInt32BE(0) % 1_000_000_0000).padStart(10, "0"));
  const now = new Date();
  const user: UserDoc = {
    _id: userId,
    email: invite.email as string,
    displayName: (invite.displayName as string) || (invite.email as string),
    title: (invite.title as string) || "",
    role: invite.role as ServerRole,
    employeeId: (invite.employeeId as string | null) ?? null,
    passwordHash: await hashPassword(password),
    passwordChangedAt: now,
    totp: { secretEnc: encryptField(secret), confirmedAt: null, lastUsedStep: -1 },
    recoveryCodes: recoveryCodes.map((c) => ({ hash: sha256(c), usedAt: null })),
    status: "invited", // becomes active only when MFA enrolment is confirmed
    failedLoginCount: 0,
    lockedUntil: null,
    lockoutLevel: 0,
    lastLockoutAt: null,
    lastLoginAt: null,
    lastLoginIp: null,
    readNotificationIds: [],
    bankViews: [],
    createdAt: now,
    updatedAt: now,
  };
  await database.collection<UserDoc>("users").insertOne(user);
  await database.collection("invites").updateOne({ _id: invite._id }, { $set: { acceptedAt: now } });
  const { token: sessionToken } = await createSession(userId, { ip: ctx.ip, userAgent: ctx.userAgent, mfaVerifiedAt: null }, database);
  await appendAudit(
    { actorUserId: userId, actorLabel: user.displayName, action: "INVITE_ACCEPTED", entityType: "user", entityId: userId, detail: `Invitation accepted for ${user.email}; password set, MFA enrolment pending.`, ip: ctx.ip },
    database,
  );
  return { userId, sessionToken, totpSecret: secret, totpAuthUrl: totpAuthUrl(secret, user.email), recoveryCodes };
}

/** Confirm TOTP enrolment for the MFA-pending session; activates the user
 *  and rotates the session into a fully privileged one. */
export async function confirmEnrolment(user: UserDoc, session: SessionDoc, code: string, db?: Db): Promise<{ token: string }> {
  const database = db ?? (await getDb());
  if (!user.totp || user.totp.confirmedAt) throw new HttpError(400, "MFA is already enrolled for this account.");
  const secret = decryptField(user.totp.secretEnc);
  const step = validateTotp(secret, code);
  if (step === null || step <= user.totp.lastUsedStep) throw new HttpError(401, GENERIC);
  await database.collection<UserDoc>("users").updateOne(
    { _id: user._id },
    { $set: { "totp.confirmedAt": new Date(), "totp.lastUsedStep": step, status: "active", updatedAt: new Date() } },
  );
  const fresh = { ...session, mfaVerifiedAt: new Date() };
  const rotated = await rotateSession(fresh, database);
  await appendAudit(
    { actorUserId: user._id, actorLabel: user.displayName, action: "MFA_ENROLLED", entityType: "user", entityId: user._id, detail: `MFA enrolment completed for ${user.email}; account active.`, ip: session.ip },
    database,
  );
  return { token: rotated.token };
}

/* ---------------------------------- login --------------------------------- */

export async function login(
  emailRaw: string,
  password: string,
  ctx: { ip: string; userAgent: string },
  db?: Db,
): Promise<{ sessionToken: string; mfaEnrolled: boolean; userId: string }> {
  const database = db ?? (await getDb());
  const email = emailRaw.trim().toLowerCase();
  // IP throttle: 20 failures / 15 min.
  if ((await recentFailures(database, { ip: ctx.ip }, 15)) >= 20) {
    await recordAttempt(database, email, ctx.ip, false, "ip_throttled");
    throw new HttpError(401, GENERIC);
  }
  const user = (await database.collection<UserDoc>("users").findOne({ email })) as UserDoc | null;
  const fail = async (reason: string): Promise<never> => {
    await recordAttempt(database, email, ctx.ip, false, reason);
    if (user) {
      await appendAudit(
        { actorUserId: user._id, actorLabel: user.displayName, action: "LOGIN_FAILED", entityType: "user", entityId: user._id, detail: `Failed sign-in for ${email} (${reason}).`, ip: ctx.ip },
        database,
      );
    }
    throw new HttpError(401, GENERIC);
  };
  if (!user || !user.passwordHash) return fail("unknown_or_no_password");
  if (user.status === "suspended" || user.status === "disabled") return fail("account_inactive");
  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) return fail("locked");
  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) {
    const failures = (await recentFailures(database, { email }, 15)) + 1;
    const patch: Record<string, unknown> = { failedLoginCount: failures, updatedAt: new Date() };
    if (failures >= 5) {
      const within24h = user.lastLockoutAt && Date.now() - user.lastLockoutAt.getTime() < 24 * 3600_000;
      const level = within24h ? Math.min(user.lockoutLevel + 1, 2) : 0;
      const minutes = [15, 30, 60][level];
      patch.lockedUntil = new Date(Date.now() + minutes * 60_000);
      patch.lockoutLevel = level;
      patch.lastLockoutAt = new Date();
      await database.collection<UserDoc>("users").updateOne({ _id: user._id }, { $set: patch });
      await appendAudit(
        { actorUserId: user._id, actorLabel: user.displayName, action: "ACCOUNT_LOCKED", entityType: "user", entityId: user._id, detail: `Account ${email} locked for ${minutes} minutes after repeated failed sign-ins.`, ip: ctx.ip },
        database,
      );
      return fail("locked_now");
    }
    await database.collection<UserDoc>("users").updateOne({ _id: user._id }, { $set: patch });
    return fail("bad_password");
  }
  // Success at the password stage.
  await database.collection<UserDoc>("users").updateOne(
    { _id: user._id },
    { $set: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date(), lastLoginIp: ctx.ip, updatedAt: new Date() } },
  );
  await recordAttempt(database, email, ctx.ip, true, "password_ok");
  const mfaEnrolled = Boolean(user.totp?.confirmedAt);
  const { token } = await createSession(user._id, { ip: ctx.ip, userAgent: ctx.userAgent, mfaVerifiedAt: null }, database);
  await appendAudit(
    { actorUserId: user._id, actorLabel: user.displayName, action: "LOGIN", entityType: "user", entityId: user._id, detail: `${user.displayName} passed password sign-in (${user.role}) — MFA ${mfaEnrolled ? "pending" : "enrolment required"}.`, ip: ctx.ip },
    database,
  );
  return { sessionToken: token, mfaEnrolled, userId: user._id };
}

/* ------------------------------ MFA verification --------------------------- */

export async function verifyMfa(
  user: UserDoc,
  session: SessionDoc,
  codeRaw: string,
  db?: Db,
): Promise<{ token: string; usedRecovery: boolean }> {
  const database = db ?? (await getDb());
  // Max 5 code attempts per session per 5 minutes — counted in-attempts log.
  const attemptKey = `mfa:${session.tokenHash.slice(0, 12)}`;
  const attempts = await recentFailures(database, { email: attemptKey }, 5);
  if (attempts >= 5) {
    await database.collection("sessions").updateOne({ tokenHash: session.tokenHash }, { $set: { revokedAt: new Date() } });
    throw new HttpError(401, "Too many MFA attempts. Sign in again.");
  }
  const code = codeRaw.replace(/[\s-]/g, "");
  let usedRecovery = false;
  let ok = false;
  if (/^\d{6}$/.test(code) && user.totp) {
    const step = validateTotp(decryptField(user.totp.secretEnc), code);
    if (step !== null && step > user.totp.lastUsedStep) {
      ok = true;
      await database.collection<UserDoc>("users").updateOne({ _id: user._id }, { $set: { "totp.lastUsedStep": step, updatedAt: new Date() } });
    }
  } else if (/^\d{10}$/.test(code)) {
    const idx = user.recoveryCodes.findIndex((c) => !c.usedAt && c.hash === sha256(code));
    if (idx >= 0) {
      ok = true;
      usedRecovery = true;
      await database.collection<UserDoc>("users").updateOne({ _id: user._id }, { $set: { [`recoveryCodes.${idx}.usedAt`]: new Date(), updatedAt: new Date() } });
    }
  }
  if (!ok) {
    await recordAttempt(database, attemptKey, session.ip, false, "mfa_failed");
    await appendAudit(
      { actorUserId: user._id, actorLabel: user.displayName, action: "MFA_FAILED", entityType: "user", entityId: user._id, detail: `Failed MFA verification for ${user.email}.`, ip: session.ip },
      database,
    );
    throw new HttpError(401, GENERIC);
  }
  await recordAttempt(database, attemptKey, session.ip, true, "mfa_ok");
  const fresh = { ...session, mfaVerifiedAt: new Date() };
  const rotated = await rotateSession(fresh, database);
  await appendAudit(
    {
      actorUserId: user._id, actorLabel: user.displayName,
      action: usedRecovery ? "MFA_RECOVERY_USED" : "MFA_VERIFIED",
      entityType: "user", entityId: user._id,
      detail: usedRecovery ? `${user.displayName} signed in with a single-use recovery code.` : `${user.displayName} completed MFA verification.`,
      ip: session.ip,
    },
    database,
  );
  return { token: rotated.token, usedRecovery };
}

/* ------------------------------- password ---------------------------------- */

export async function changePassword(
  user: UserDoc,
  session: SessionDoc,
  current: string,
  next: string,
  totpCode: string,
  db?: Db,
): Promise<{ token: string }> {
  const database = db ?? (await getDb());
  if (!user.passwordHash || !(await verifyPassword(user.passwordHash, current))) throw new HttpError(401, GENERIC);
  const policyError = passwordPolicyError(next);
  if (policyError) throw new HttpError(400, policyError);
  if (!user.totp?.confirmedAt) throw new HttpError(400, "MFA enrolment is required first.");
  const step = validateTotp(decryptField(user.totp.secretEnc), totpCode);
  if (step === null || step <= user.totp.lastUsedStep) throw new HttpError(401, GENERIC);
  await database.collection<UserDoc>("users").updateOne(
    { _id: user._id },
    { $set: { passwordHash: await hashPassword(next), passwordChangedAt: new Date(), "totp.lastUsedStep": step, updatedAt: new Date() } },
  );
  await revokeAllUserSessions(user._id, session.tokenHash, database);
  const rotated = await rotateSession({ ...session, mfaVerifiedAt: session.mfaVerifiedAt ?? new Date() }, database);
  await appendAudit(
    { actorUserId: user._id, actorLabel: user.displayName, action: "PASSWORD_CHANGED", entityType: "user", entityId: user._id, detail: `Password changed for ${user.email}; all other sessions revoked.`, ip: session.ip },
    database,
  );
  return { token: rotated.token };
}

/* --------------------------------- admin ops -------------------------------- */

export async function adminResetMfa(actor: { userId: string; displayName: string }, userId: string, db?: Db): Promise<void> {
  const database = db ?? (await getDb());
  if (actor.userId === userId) throw new HttpError(400, "You cannot reset your own MFA. Use a recovery code or ask another Super Admin.");
  const user = (await database.collection<UserDoc>("users").findOne({ _id: userId })) as UserDoc | null;
  if (!user) throw new HttpError(404, "User not found.");
  await database.collection<UserDoc>("users").updateOne(
    { _id: userId },
    { $set: { totp: { secretEnc: encryptField(generateTotpSecret()), confirmedAt: null, lastUsedStep: -1 }, updatedAt: new Date() } },
  );
  await revokeAllUserSessions(userId, undefined, database);
  await appendAudit(
    { actorUserId: actor.userId, actorLabel: actor.displayName, action: "MFA_RESET", entityType: "user", entityId: userId, detail: `MFA reset for ${user.email} by ${actor.displayName}; sessions revoked, re-enrolment forced at next sign-in.`, ip: undefined },
    database,
  );
}

export async function adminSetStatus(
  actor: { userId: string; displayName: string },
  userId: string,
  status: "active" | "suspended" | "disabled",
  db?: Db,
): Promise<void> {
  const database = db ?? (await getDb());
  const user = (await database.collection<UserDoc>("users").findOne({ _id: userId })) as UserDoc | null;
  if (!user) throw new HttpError(404, "User not found.");
  await database.collection<UserDoc>("users").updateOne({ _id: userId }, { $set: { status, updatedAt: new Date() } });
  if (status !== "active") await revokeAllUserSessions(userId, undefined, database);
  await appendAudit(
    { actorUserId: actor.userId, actorLabel: actor.displayName, action: status === "active" ? "USER_REACTIVATED" : "USER_SUSPENDED", entityType: "user", entityId: userId, detail: `${user.email} set to ${status} by ${actor.displayName}.` },
    database,
  );
}

/** Enrolment secret for a user whose MFA was reset — delivered at their
 *  next login via the MFA-pending flow (POST /api/auth/mfa/enroll-secret). */
export async function getEnrolmentSecret(user: UserDoc): Promise<{ secret: string; authUrl: string }> {
  if (!user.totp) throw new HttpError(400, "No MFA enrolment is pending for this account.");
  const secret = decryptField(user.totp.secretEnc);
  return { secret, authUrl: totpAuthUrl(secret, user.email) };
}
