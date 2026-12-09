/* Drives the local production build through the full demo flow and captures
   every key screen at desktop (1440) and mobile (390) widths.
   Flow: login as MD → create run → sign out → login as Finance →
   approve (four-eyes) → lock → payslips. */
import puppeteer from "puppeteer";
import fs from "node:fs";

const BASE = "http://localhost:3100";
const OUT = new URL("../screenshots-brand/", import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function shot(page, name) {
  await sleep(700);
  await page.screenshot({ path: `${OUT}${name}.png`, fullPage: true });
  console.log("shot:", name);
}
async function clickText(page, substr, tag = "button") {
  const ok = await page.evaluate((s, t) => {
    const els = [...document.querySelectorAll(t)];
    const el = els.find((b) => b.textContent.includes(s));
    if (el) { el.click(); return true; }
    return false;
  }, substr, tag);
  if (!ok) throw new Error(`click failed: ${substr}`);
}

const browser = await puppeteer.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

/* ------------------------------ desktop ------------------------------ */
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await shot(page, "01-login-desktop");

await clickText(page, "Shervin Fallahdoust");
await page.waitForFunction(() => location.pathname === "/", { timeout: 10000 });
await shot(page, "02-dashboard-desktop");

await page.goto(`${BASE}/employees`, { waitUntil: "networkidle0" });
await shot(page, "03-employees-desktop");

await page.goto(`${BASE}/employees/EMP001`, { waitUntil: "networkidle0" });
await shot(page, "04-employee-detail-desktop");

await page.goto(`${BASE}/payroll`, { waitUntil: "networkidle0" });
await clickText(page, "run");
await page.waitForFunction(() => location.pathname.startsWith("/payroll/RUN-"), { timeout: 10000 });
const runPath = await page.evaluate(() => location.pathname);
await shot(page, "05-payroll-run-desktop");

// Sign out via the visible sign-out button, in as Laura (Finance) — four-eyes approval
await page.evaluate(() => {
  const btns = [...document.querySelectorAll('button[title="Sign out"]')];
  (btns.find((b) => b.offsetParent !== null) ?? btns[0])?.click();
});
await page.waitForFunction(() => location.pathname === "/login", { timeout: 10000 });
await clickText(page, "Laura Petrauskaitė");
await page.waitForFunction(() => location.pathname === "/", { timeout: 10000 });
await page.goto(`${BASE}${runPath}`, { waitUntil: "networkidle0" });
await clickText(page, "Approve run");
await sleep(500);
await clickText(page, "Lock run");
await sleep(500);
await shot(page, "06-payroll-run-locked-desktop");

await page.goto(`${BASE}/payslips`, { waitUntil: "networkidle0" });
await shot(page, "07-payslips-desktop");

await page.goto(`${BASE}/payslips/PS-2026-12-EMP003`, { waitUntil: "networkidle0" });
await shot(page, "08-payslip-desktop");

await page.goto(`${BASE}/bank`, { waitUntil: "networkidle0" });
await shot(page, "09-bank-desktop");

await page.goto(`${BASE}/audit`, { waitUntil: "networkidle0" });
await shot(page, "10-audit-desktop");

await page.goto(`${BASE}/settings`, { waitUntil: "networkidle0" });
await shot(page, "11-tax-rules-desktop");

/* ------------------------------ mobile ------------------------------- */
const mobCtx = await browser.createBrowserContext(); // fresh storage → logged out
const mob = await mobCtx.newPage();
await mob.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
// share the same localStorage origin state by re-login as Laura
await mob.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await shot(mob, "12-login-mobile");
await clickText(mob, "Shervin Fallahdoust");
await mob.waitForFunction(() => location.pathname === "/", { timeout: 10000 });
await shot(mob, "13-dashboard-mobile");
// Build a run in this fresh context so the payslip exists, then view it.
await mob.goto(`${BASE}/payroll`, { waitUntil: "networkidle0" });
await clickText(mob, "run");
await mob.waitForFunction(() => location.pathname.startsWith("/payroll/RUN-"), { timeout: 10000 });
const mobRun = await mob.evaluate(() => location.pathname);
await mob.evaluate(() => {
  const btns = [...document.querySelectorAll('button[title="Sign out"]')];
  (btns.find((b) => b.offsetParent !== null) ?? btns[0])?.click();
});
await mob.waitForFunction(() => location.pathname === "/login", { timeout: 10000 });
await clickText(mob, "Laura Petrauskaitė");
await mob.waitForFunction(() => location.pathname === "/", { timeout: 10000 });
await mob.goto(`${BASE}${mobRun}`, { waitUntil: "networkidle0" });
await clickText(mob, "Approve run");
await sleep(400);
await clickText(mob, "Lock run");
await sleep(400);
await mob.goto(`${BASE}/payslips/PS-2026-12-EMP003`, { waitUntil: "networkidle0" });
await shot(mob, "14-payslip-mobile");

await browser.close();
console.log("ALL DONE");
