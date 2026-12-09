/**
 * Screenshots of the production auth flows (login, invite acceptance +
 * MFA enrolment, MFA verification) against the DB-backed production
 * build, desktop + mobile, into screenshots-prod/.
 *
 * Boots its own throwaway mongod + the production build on port 3102,
 * seeds the demo dataset, invites a screenshot user via the operator
 * CLI, and drives the real flow in Chromium. The TOTP secret is read
 * from the enrolment screen itself (it is displayed for manual entry).
 */
import { spawn } from "child_process";
import { mkdtempSync, rmSync, existsSync, mkdirSync } from "fs";
import { join } from "path";
import { randomBytes } from "crypto";
import { createRequire } from "module";
import puppeteer from "puppeteer";

const require = createRequire(import.meta.url);
const { TOTP, Secret } = require("otpauth");

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = join(ROOT, "screenshots-prod");
mkdirSync(OUT, { recursive: true });
const MONGO_PORT = 27097;
const APP_PORT = 3102;
const BASE = `http://127.0.0.1:${APP_PORT}`;
const DBPATH = mkdtempSync(join(process.env.HOME, "workspace/.work/valida-shots-"));
const ENV = {
  ...process.env,
  MONGODB_URI: `mongodb://127.0.0.1:${MONGO_PORT}`,
  MONGODB_DB: "valida_shots",
  FIELD_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
  DASHBOARD_PUBLIC_URL: BASE,
  APP_ENV: "production",
  NODE_ENV: "production",
};
const mongodBin = process.env.MONGOD_BINARY
  ?? (existsSync("/home/hatch/workspace/.work/mongodl/mongodb-linux-x86_64-ubuntu2404-8.3.16/bin/mongod")
    ? "/home/hatch/workspace/.work/mongodl/mongodb-linux-x86_64-ubuntu2404-8.3.16/bin/mongod"
    : "mongod");

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], ...opts });
    let out = ""; let err = "";
    proc.stdout.on("data", (d) => { out += d; });
    proc.stderr.on("data", (d) => { err += d; });
    proc.on("error", reject);
    proc.on("exit", (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} exited ${code}: ${err.slice(-400)}`))));
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let mongod; let app; let browser;
try {
  mongod = spawn(mongodBin, ["--dbpath", DBPATH, "--port", String(MONGO_PORT), "--bind_ip", "127.0.0.1", "--nounixsocket"], { stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((resolve, reject) => {
    let buf = "";
    mongod.stdout.on("data", (d) => { buf += d; if (buf.toLowerCase().includes("waiting for connections")) resolve(); });
    mongod.on("error", reject);
    setTimeout(() => reject(new Error("mongod timeout")), 60_000);
  });
  mongod.stdout.resume(); mongod.stderr.resume();
  await run("npx", ["tsx", "scripts/seed.ts"], { cwd: ROOT, env: ENV });

  app = spawn(process.execPath, [join(ROOT, "node_modules/next/dist/bin/next"), "start", "-p", String(APP_PORT)], { cwd: ROOT, env: ENV, stdio: ["ignore", "pipe", "pipe"], detached: true });
  app.stdout.on("data", () => undefined);
  app.stderr.on("data", () => undefined);
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`${BASE}/api/health`); if (r.ok) break; } catch { /* wait */ }
    await sleep(1000);
  }

  const cliOut = await run("npx", ["tsx", "scripts/create-invite.ts", "--email", "shots@valida.test", "--name", "Screenshot User", "--role", "Super Admin"], { cwd: ROOT, env: ENV });
  const token = cliOut.match(/accept-invite\?t=([A-Za-z0-9_-]+)/)?.[1];
  if (!token) throw new Error("no invite token");

  browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const page = await browser.newPage();

  // 1 — Sign-in, desktop + mobile.
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.screenshot({ path: join(OUT, "01-login-desktop.png") });
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await sleep(400);
  await page.screenshot({ path: join(OUT, "02-login-mobile.png") });

  // 2 — Invite acceptance: set password (desktop).
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${BASE}/accept-invite?t=${token}`, { waitUntil: "networkidle0" });
  await page.type("#pw", "shots-password-123");
  await page.type("#pw2", "shots-password-123");
  await page.screenshot({ path: join(OUT, "03-accept-invite-desktop.png") });
  await page.click('button[type="submit"]');
  await page.waitForSelector("#code", { timeout: 20_000 });
  await sleep(600);
  // 3 — Enrolment screen (QR + manual secret + recovery codes).
  await page.screenshot({ path: join(OUT, "04-mfa-enrol-desktop.png"), fullPage: true });
  const secret = await page.evaluate(() => {
    const m = document.body.innerText.match(/[A-Z2-7]{32,}/);
    return m ? m[0] : null;
  });
  if (!secret) throw new Error("TOTP secret not found on enrolment screen");
  const code = new TOTP({ secret: Secret.fromBase32(secret), digits: 6, period: 30, algorithm: "SHA1" }).generate();
  await page.type("#code", code);
  await page.click('button[type="submit"]');
  await sleep(2500);
  // 4 — Signed-in home (seeded data, real session).
  await page.screenshot({ path: join(OUT, "05-home-after-login-desktop.png") });

  // 5 — Clear the session cookies, then login again → MFA verify screen.
  const cookies = await page.cookies();
  if (cookies.length) await page.deleteCookie(...cookies);
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.type("#email", "shots@valida.test");
  await page.type("#password", "shots-password-123");
  await page.click('button[type="submit"]');
  await page.waitForSelector("#code", { timeout: 20_000 });
  await sleep(500);
  await page.screenshot({ path: join(OUT, "06-mfa-verify-desktop.png") });
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await sleep(400);
  await page.screenshot({ path: join(OUT, "07-mfa-verify-mobile.png") });

  console.log("screenshots written to", OUT);
} finally {
  try { await browser?.close(); } catch { /* noop */ }
  try { if (app?.pid) process.kill(-app.pid, "SIGKILL"); } catch { /* noop */ }
  try { mongod?.kill("SIGKILL"); } catch { /* noop */ }
  await sleep(500);
  rmSync(DBPATH, { recursive: true, force: true });
}
