/**
 * End-to-end proof against the DB-backed production build:
 *   invite → set password → enrol MFA → login → MFA → create payroll run
 *   → four-eyes (creator approve = 403) → second user approves → lock
 *   → app restart → data (and session) still there.
 * Also: POST /api/auth/register must 404 (invite-only, PRODUCTION-SPEC §4.1).
 *
 * Everything runs against a throwaway local mongod and a test-only
 * field-encryption key generated for this run — nothing real is touched.
 *
 *   node scripts/e2e-proof.mjs
 */
import { spawn } from "child_process";

/**
 * Async child runner. execFileSync must NOT be used here: it freezes this
 * process's event loop, mongod's log pipe fills, mongod blocks on write
 * and every database operation stalls — a real deadlock this script hit.
 */
function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], ...opts });
    let out = "";
    let err = "";
    proc.stdout.on("data", (d) => { out += d; });
    proc.stderr.on("data", (d) => { err += d; });
    proc.on("error", reject);
    proc.on("exit", (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} ${args.join(" ")} exited ${code}: ${err.slice(-500)}`))));
  });
}
import { mkdtempSync, rmSync, existsSync } from "fs";
import { join } from "path";
import { randomBytes } from "crypto";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { TOTP, Secret } = require("otpauth");

const ROOT = new URL("..", import.meta.url).pathname;
const MONGO_PORT = 27098;
const APP_PORT = 3101;
const BASE = `http://127.0.0.1:${APP_PORT}`;
const DBPATH = mkdtempSync(join(process.env.HOME, "workspace/.work/valida-e2e-"));
const FIELD_KEY = randomBytes(32).toString("base64");
const ENV = {
  ...process.env,
  MONGODB_URI: `mongodb://127.0.0.1:${MONGO_PORT}`,
  MONGODB_DB: "valida_e2e",
  FIELD_ENCRYPTION_KEY: FIELD_KEY,
  DASHBOARD_PUBLIC_URL: BASE,
  APP_ENV: "production",
  NODE_ENV: "production",
};

const mongodBin = process.env.MONGOD_BINARY
  ?? (existsSync("/home/hatch/workspace/.work/mongodl/mongodb-linux-x86_64-ubuntu2404-8.3.16/bin/mongod")
    ? "/home/hatch/workspace/.work/mongodl/mongodb-linux-x86_64-ubuntu2404-8.3.16/bin/mongod"
    : "mongod");

let failures = 0;
function check(label, cond, extra = "") {
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}${extra ? ` — ${extra}` : ""}`);
  if (!cond) failures++;
}

function totp(secret) {
  return new TOTP({ secret: Secret.fromBase32(secret), digits: 6, period: 30, algorithm: "SHA1" }).generate();
}

class Client {
  constructor() { this.cookies = new Map(); }
  async req(method, path, body) {
    const headers = { "Content-Type": "application/json" };
    const cookie = [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    if (cookie) headers.Cookie = cookie;
    if (method !== "GET" && this.csrf) headers["x-csrf-token"] = this.csrf;
    const res = await fetch(`${BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined, redirect: "manual" });
    for (const sc of res.headers.getSetCookie()) {
      const [pair] = sc.split(";");
      const idx = pair.indexOf("=");
      const name = pair.slice(0, idx).trim();
      const value = pair.slice(idx + 1).trim();
      if (value) this.cookies.set(name, value); else this.cookies.delete(name);
    }
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }
  async refreshCsrf() {
    const r = await this.req("GET", "/api/auth/csrf");
    this.csrf = r.data.csrfToken;
  }
}

async function waitForHealth(tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return true;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

function startApp() {
  // Direct node invocation + own process group, so the restart below can
  // kill the whole tree (npx/next wrappers orphan the server worker).
  const proc = spawn(process.execPath, [join(ROOT, "node_modules/next/dist/bin/next"), "start", "-p", String(APP_PORT)], { cwd: ROOT, env: ENV, stdio: ["ignore", "pipe", "pipe"], detached: true });
  // Both pipes must be drained forever — a full pipe buffer would block
  // the server process mid-request (this exact deadlock hung an earlier
  // run of this script against mongod's log pipe).
  proc.stdout.on("data", () => undefined);
  proc.stderr.on("data", (d) => process.stderr.write(`[app] ${d}`));
  return proc;
}

async function enrolUser(acceptToken, password) {
  const c = new Client();
  const accepted = await c.req("POST", "/api/auth/accept-invite", { token: acceptToken, password });
  if (accepted.status !== 200) throw new Error(`accept-invite failed: ${accepted.status} ${JSON.stringify(accepted.data)}`);
  await c.refreshCsrf();
  const enrolled = await c.req("POST", "/api/auth/mfa/enroll", { code: totp(accepted.data.totpSecret) });
  if (enrolled.status !== 200) throw new Error(`enrol failed: ${enrolled.status} ${JSON.stringify(enrolled.data)}`);
  return { client: c, secret: accepted.data.totpSecret, recoveryCodes: accepted.data.recoveryCodes };
}

async function loginUser(email, password, secret, recoveryCode) {
  const c = new Client();
  const login = await c.req("POST", "/api/auth/login", { email, password });
  if (login.status !== 200) throw new Error(`login failed: ${login.status} ${JSON.stringify(login.data)}`);
  await c.refreshCsrf();
  // Enrolment consumed the current TOTP step, so the first fresh login
  // uses a recovery code (also proving that path end-to-end); later
  // logins would use a fresh TOTP step.
  const mfa = await c.req("POST", "/api/auth/mfa/verify", { code: recoveryCode ?? totp(secret) });
  if (mfa.status !== 200) throw new Error(`mfa failed: ${mfa.status} ${JSON.stringify(mfa.data)}`);
  await c.refreshCsrf();
  return c;
}

let mongod;
let app;
// Watchdog: this proof must never hang silently.
setTimeout(() => { console.error("E2E watchdog fired — aborting."); process.exit(2); }, 300_000).unref();
try {
  mongod = spawn(mongodBin, ["--dbpath", DBPATH, "--port", String(MONGO_PORT), "--bind_ip", "127.0.0.1", "--nounixsocket"], { stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((resolve, reject) => {
    let buf = "";
    mongod.stdout.on("data", (d) => { buf += d; if (buf.toLowerCase().includes("waiting for connections")) resolve(); });
    mongod.on("error", (e) => reject(new Error(`mongod spawn failed: ${e.message}`)));
    mongod.on("exit", (c) => reject(new Error(`mongod exited ${c}`)));
    setTimeout(() => reject(new Error("mongod start timeout")), 60_000);
  });
  // Keep draining mongod's log pipes — see startApp() for why.
  mongod.stdout.resume();
  mongod.stderr.resume();
  console.log("mongod up");

  await run("npx", ["tsx", "scripts/seed.ts"], { cwd: ROOT, env: ENV });
  console.log("seed loaded");

  app = startApp();
  check("production app boots and /api/health is green", await waitForHealth());

  const anon = new Client();
  const reg = await anon.req("POST", "/api/auth/register", { email: "x@y.z", password: "whatever-12345" });
  check("POST /api/auth/register is 404 (invite-only)", reg.status === 404, `got ${reg.status}`);

  // First user (Super Admin) via the operator CLI — the break-glass path.
  const cliOut = await run("npx", ["tsx", "scripts/create-invite.ts", "--email", "md@valida.test", "--name", "MD User", "--role", "Super Admin"], { cwd: ROOT, env: ENV });
  const token1 = cliOut.match(/accept-invite\?t=([A-Za-z0-9_-]+)/)?.[1];
  check("operator CLI created the first invite", Boolean(token1));
  const md = await enrolUser(token1, "md-password-12345");
  check("Super Admin accepted invite + enrolled MFA", true);

  // Second user (Finance) invited through the admin API by the MD.
  await md.client.refreshCsrf();
  const inv2 = await md.client.req("POST", "/api/admin/invites", { email: "fin@valida.test", name: "Finance User", role: "Finance" });
  const token2 = inv2.data.acceptUrl?.match(/t=([A-Za-z0-9_-]+)/)?.[1];
  check("admin API invite issued for Finance user", inv2.status === 200 && Boolean(token2), `status ${inv2.status}`);
  const fin = await enrolUser(token2, "fin-password-12345");
  check("Finance user accepted invite + enrolled MFA", true);

  // Fresh logins with MFA for both.
  const mdLive = await loginUser("md@valida.test", "md-password-12345", md.secret, md.recoveryCodes[0]);
  const finLive = await loginUser("fin@valida.test", "fin-password-12345", fin.secret, fin.recoveryCodes[0]);
  check("both users completed password + MFA login", true);

  // Payroll: Finance creates the run; creator cannot approve (four-eyes).
  const created = await finLive.req("POST", "/api/payroll/runs", { period: "2027-03" });
  check("Finance created payroll run 2027-03", created.status === 201 && created.data.run?.status === "calculated", `status ${created.status}`);
  const runId = created.data.run?.id;
  const selfApprove = await finLive.req("POST", `/api/payroll/runs/${runId}/approve`, {});
  check("creator approving own run is refused (four-eyes, 403)", selfApprove.status === 403, `got ${selfApprove.status}`);
  const approved = await mdLive.req("POST", `/api/payroll/runs/${runId}/approve`, {});
  check("MD (different person) approved the run", approved.status === 200 && approved.data.run?.status === "approved", `status ${approved.status}`);
  const locked = await mdLive.req("POST", `/api/payroll/runs/${runId}/lock`, {});
  check("run locked; payslips issued", locked.status === 200 && locked.data.run?.status === "locked", `status ${locked.status}`);
  const boot1 = await mdLive.req("GET", "/api/bootstrap");
  const payslipCount = boot1.data.runs?.find((r) => r.id === runId)?.lines?.length ?? 0;
  check("bootstrap shows the locked run with its lines", payslipCount > 0, `${payslipCount} lines`);

  // Restart the app — data AND the session must survive (all server-side).
  try { process.kill(-app.pid, "SIGKILL"); } catch { app.kill("SIGKILL"); }
  await new Promise((r) => setTimeout(r, 2000));
  app = startApp();
  check("app restarted healthy", await waitForHealth());
  const boot2 = await mdLive.req("GET", "/api/bootstrap");
  const runAfter = boot2.data.runs?.find((r) => r.id === runId);
  check("after restart: same session works, run still locked in DB", boot2.status === 200 && runAfter?.status === "locked", `status ${boot2.status}, run ${runAfter?.status}`);
  const payslips = await mdLive.req("GET", "/api/payslips");
  const march = (payslips.data.payslips ?? []).filter((p) => p.period === "2027-03");
  check("payslips for 2027-03 persisted", march.length === payslipCount, `${march.length} payslips`);

  console.log(failures === 0 ? "\nE2E PROOF: ALL CHECKS PASSED" : `\nE2E PROOF: ${failures} CHECK(S) FAILED`);
  process.exitCode = failures === 0 ? 0 : 1;
} finally {
  try { if (app?.pid) process.kill(-app.pid, "SIGKILL"); } catch { /* noop */ }
  try { app?.kill("SIGKILL"); } catch { /* noop */ }
  try { mongod?.kill("SIGKILL"); } catch { /* noop */ }
  await new Promise((r) => setTimeout(r, 500));
  rmSync(DBPATH, { recursive: true, force: true });
}
