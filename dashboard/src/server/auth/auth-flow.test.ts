import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "mongodb";
import { startTestDb } from "../testdb";
import { createInvite, acceptInvite, confirmEnrolment, login, verifyMfa, type UserDoc } from "./service";
import { createSession, resolveSession, revokeAllUserSessions, hashToken } from "./sessions";
import { generateTotp } from "./totp";
import { HttpError } from "./guard";

const CTX = { ip: "203.0.113.10", userAgent: "Vitest" };
const PASSWORD = "correct horse battery 9";

let db: Db;
let stop: () => Promise<void>;

async function getUser(email: string): Promise<UserDoc> {
  const u = await db.collection<UserDoc>("users").findOne({ email });
  if (!u) throw new Error("user missing");
  return u;
}

async function makeActiveUser(email: string): Promise<{ user: UserDoc; secret: string; recoveryCodes: string[] }> {
  const invite = await createInvite({ userId: "USR-ADMIN", displayName: "Admin" }, { email, role: "employee", displayName: "Test User" }, db);
  const accepted = await acceptInvite(invite.token, PASSWORD, CTX, db);
  const user = await getUser(email);
  const session = await db.collection("sessions").findOne({ tokenHash: hashToken(accepted.sessionToken) });
  await confirmEnrolment(user, session as never, generateTotp(accepted.totpSecret), db);
  return { user: await getUser(email), secret: accepted.totpSecret, recoveryCodes: accepted.recoveryCodes };
}

beforeAll(async () => {
  ({ db, stop } = await startTestDb());
}, 120_000);

afterAll(async () => { await stop(); });

describe("invite → password → MFA enrolment → login (PRODUCTION-SPEC §4)", () => {
  it("runs the full enrolment flow and activates the account only after MFA", async () => {
    const invite = await createInvite({ userId: "USR-ADMIN", displayName: "Admin" }, { email: "flow@valida.test", role: "finance", displayName: "Flow User" }, db);
    const accepted = await acceptInvite(invite.token, PASSWORD, CTX, db);
    expect(accepted.recoveryCodes).toHaveLength(10);
    let user = await getUser("flow@valida.test");
    expect(user.status).toBe("invited"); // not active until enrolment completes
    const pending = await resolveSession(accepted.sessionToken, db);
    expect(pending.ok).toBe(true);
    if (pending.ok) expect(pending.session.mfaVerifiedAt).toBeNull();
    const session = await db.collection("sessions").findOne({ tokenHash: hashToken(accepted.sessionToken) });
    await confirmEnrolment(user, session as never, generateTotp(accepted.totpSecret), db);
    user = await getUser("flow@valida.test");
    expect(user.status).toBe("active");
    // The invite is single-use.
    await expect(acceptInvite(invite.token, PASSWORD, CTX, db)).rejects.toBeInstanceOf(HttpError);
  });

  it("rejects a weak password at invite acceptance", async () => {
    const invite = await createInvite({ userId: "USR-ADMIN", displayName: "Admin" }, { email: "weak@valida.test", role: "employee" }, db);
    await expect(acceptInvite(invite.token, "short", CTX, db)).rejects.toBeInstanceOf(HttpError);
  });

  it("login requires MFA; a TOTP code works exactly once (replay rejected)", async () => {
    const { secret } = await makeActiveUser("replay@valida.test");
    // Enrolment consumed the current TOTP step (correctly). Reset the
    // used-step marker so this test exercises verifyMfa's own replay
    // protection, not the enrolment step.
    await db.collection("users").updateOne({ email: "replay@valida.test" }, { $set: { "totp.lastUsedStep": -1 } });
    const first = await login("replay@valida.test", PASSWORD, CTX, db);
    expect(first.mfaEnrolled).toBe(true);
    const user = await getUser("replay@valida.test");
    const s1 = await db.collection("sessions").findOne({ tokenHash: hashToken(first.sessionToken) });
    const code = generateTotp(secret);
    const verified = await verifyMfa(user, s1 as never, code, db);
    expect(verified.usedRecovery).toBe(false);
    // Same code, new (rotated) session → replay must fail on lastUsedStep.
    const s2 = await db.collection("sessions").findOne({ tokenHash: hashToken(verified.token) });
    await expect(verifyMfa(await getUser("replay@valida.test"), s2 as never, code, db)).rejects.toBeInstanceOf(HttpError);
  });

  it("recovery codes are single-use and audited", async () => {
    const { recoveryCodes } = await makeActiveUser("recovery@valida.test");
    const code = recoveryCodes[0];
    const l1 = await login("recovery@valida.test", PASSWORD, CTX, db);
    const s1 = await db.collection("sessions").findOne({ tokenHash: hashToken(l1.sessionToken) });
    const v = await verifyMfa(await getUser("recovery@valida.test"), s1 as never, code, db);
    expect(v.usedRecovery).toBe(true);
    const audit = await db.collection("audit_log").findOne({ action: "MFA_RECOVERY_USED" });
    expect(audit).not.toBeNull();
    const l2 = await login("recovery@valida.test", PASSWORD, CTX, db);
    const s2 = await db.collection("sessions").findOne({ tokenHash: hashToken(l2.sessionToken) });
    await expect(verifyMfa(await getUser("recovery@valida.test"), s2 as never, code, db)).rejects.toBeInstanceOf(HttpError);
  });

  it("locks the account after 5 failed passwords — even the right password then fails", async () => {
    await makeActiveUser("lock@valida.test");
    for (let i = 0; i < 5; i++) {
      await expect(login("lock@valida.test", "wrong password attempt", CTX, db)).rejects.toBeInstanceOf(HttpError);
    }
    await expect(login("lock@valida.test", PASSWORD, CTX, db)).rejects.toBeInstanceOf(HttpError);
    const user = await getUser("lock@valida.test");
    expect(user.lockedUntil).not.toBeNull();
  });

  it("sessions expire (absolute) and revocation is immediate", async () => {
    const { user } = await makeActiveUser("sess@valida.test");
    const { token, doc } = await createSession(user._id, { ip: CTX.ip, userAgent: CTX.userAgent, mfaVerifiedAt: new Date() }, db);
    expect((await resolveSession(token, db)).ok).toBe(true);
    await db.collection("sessions").updateOne({ _id: doc._id as never }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await resolveSession(token, db)).ok).toBe(false);
    const again = await createSession(user._id, { ip: CTX.ip, userAgent: CTX.userAgent, mfaVerifiedAt: new Date() }, db);
    await revokeAllUserSessions(user._id, undefined, db);
    expect((await resolveSession(again.token, db)).ok).toBe(false);
  });
});
