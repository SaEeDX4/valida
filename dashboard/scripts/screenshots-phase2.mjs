/* Phase 2 drive-through: filings generation → upload → acceptance, leave
   request creation + approval, and the employee self-service restrictions
   (as Saeed: My space shows ONLY his data; admin pages are restricted,
   including a direct URL to another employee's payslip).
   Captures screenshots-phase2/ at desktop (1440) and mobile (390).
   Exits non-zero if any assertion fails. */
import puppeteer from "puppeteer";
import fs from "node:fs";

const BASE = "http://localhost:3100";
const OUT = new URL("../screenshots-phase2/", import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
function assert(name, cond) {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
  if (!cond) failures++;
}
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
async function signOut(page) {
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button[title="Sign out"]')];
    (btns.find((b) => b.offsetParent !== null) ?? btns[0])?.click();
  });
  await page.waitForFunction(() => location.pathname === "/login", { timeout: 10000 });
}
async function loginAs(page, namePart) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await clickText(page, namePart);
  await page.waitForFunction(() => location.pathname === "/", { timeout: 10000 });
}
async function bodyText(page) {
  // Normalise lt-LT number separators (narrow NBSP / NBSP) to plain spaces.
  const t = await page.evaluate(() => document.body.innerText);
  return t.replace(/[  ]/g, " ");
}
async function buildLockedRun(page) {
  await page.goto(`${BASE}/payroll`, { waitUntil: "networkidle0" });
  await clickText(page, "run");
  await page.waitForFunction(() => location.pathname.startsWith("/payroll/RUN-"), { timeout: 10000 });
  const runPath = await page.evaluate(() => location.pathname);
  await signOut(page);
  await loginAs(page, "Laura Petrauskaitė");
  await page.goto(`${BASE}${runPath}`, { waitUntil: "networkidle0" });
  await clickText(page, "Approve run");
  await sleep(500);
  await clickText(page, "Lock run");
  await sleep(500);
  return runPath;
}

const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

/* ------------------------------ desktop ------------------------------ */
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await loginAs(page, "Shervin Fallahdoust");
await shot(page, "01-admin-dashboard-desktop");

const runPath = await buildLockedRun(page); // continues signed in as Laura (Finance)
await page.goto(`${BASE}${runPath}`, { waitUntil: "networkidle0" });
await shot(page, "02-payroll-run-locked-leave-note-desktop");

/* Filings: generate → upload → accept (GPM313), upload only (SAM) */
await page.goto(`${BASE}/filings`, { waitUntil: "networkidle0" });
await clickText(page, "Generate GPM313 + SAM");
await sleep(600);
let txt = await bodyText(page);
assert("filings generated — GPM total shown", txt.includes("1 657,81") || txt.includes("1657"));
assert("filings generated — honesty boundary visible", txt.includes("never means"));
await shot(page, "03-filings-generated-desktop");
await clickText(page, "Mark as uploaded"); // GPM313 (first)
await sleep(500);
await page.evaluate(() => {
  const input = document.querySelector('input[name="receiptNo"]');
  input.value = "EDS-2026-000123";
  input.dispatchEvent(new Event("input", { bubbles: true }));
});
await clickText(page, "Record acceptance");
await sleep(600);
txt = await bodyText(page);
assert("GPM313 accepted with receipt number", txt.includes("EDS-2026-000123"));
await clickText(page, "Mark as uploaded"); // SAM (now the remaining one)
await sleep(500);
await shot(page, "04-filings-accepted-desktop");

/* Leave: seed state → new request via the form → approve Tomas */
await page.goto(`${BASE}/leave`, { waitUntil: "networkidle0" });
await shot(page, "05-leave-desktop");
await page.evaluate(() => {
  const set = (sel, v) => { const el = document.querySelector(sel); el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); el.dispatchEvent(new Event("input", { bubbles: true })); };
  set("#lv-employee", "EMP004");
  set("#lv-type", "annual");
  set("#lv-start", "2027-02-01");
  set("#lv-end", "2027-02-05");
  set("#lv-note", "Winter break");
});
await clickText(page, "Submit request");
await sleep(600);
txt = await bodyText(page);
assert("new leave request created via form", txt.includes("Winter break") && txt.includes("Greta"));
// Approve TOMAS's request specifically (LV-2026-003) — click the Approve
// button inside that request's own row, never the first Approve on the page.
const clickedTomas = await page.evaluate(() => {
  const candidates = [...document.querySelectorAll("div")].filter(
    (d) => d.textContent.includes("LV-2026-003") &&
      [...d.querySelectorAll("button")].some((b) => b.textContent.trim() === "Approve"),
  );
  candidates.sort((a, b) => a.textContent.length - b.textContent.length);
  const btn = candidates[0] && [...candidates[0].querySelectorAll("button")].find((b) => b.textContent.trim() === "Approve");
  if (btn) { btn.click(); return true; }
  return false;
});
assert("found Approve inside Tomas's request row", clickedTomas);
await sleep(600);
const tomasOk = await page.evaluate(() => {
  // The full request row (incl. its status pill) must read Approved + Decided by Laura.
  return [...document.querySelectorAll("div")].some(
    (d) => d.textContent.includes("LV-2026-003") && d.textContent.includes("Decided by Laura") &&
      d.textContent.includes("Approved") && !d.textContent.includes("Pending decision") &&
      d.textContent.length < 400,
  );
});
assert("Tomas request approved by Laura", tomasOk);
txt = await bodyText(page);
assert("Tomas balance moved pending → used", txt.includes("Used: 4") || txt.includes("Used:4"));
await shot(page, "06-leave-decided-desktop");

/* Employee detail with leave section */
await page.goto(`${BASE}/employees/EMP002`, { waitUntil: "networkidle0" });
await shot(page, "07-employee-detail-leave-desktop");

/* Self-service as Saeed */
await signOut(page);
await loginAs(page, "Saeed Sharifzadeh");
txt = await bodyText(page);
assert("employee home is My space", txt.includes("My space"));
assert("My space shows Saeed's own net", txt.includes("2 516,80"));
assert("My space hides Laura", !txt.includes("Petrauskaitė") && !txt.includes("EMP002"));
assert("My space hides Tomas", !txt.includes("Kazlauskas"));
assert("My space hides Greta", !txt.includes("Jankauskaitė"));
assert("My space hides company totals", !txt.includes("9 791,45") && !txt.includes("5 996,65"));
await shot(page, "08-my-space-desktop");

await page.goto(`${BASE}/employees`, { waitUntil: "networkidle0" });
txt = await bodyText(page);
assert("employees directory restricted for Employee", txt.includes("restricted"));
await shot(page, "09-employee-restricted-desktop");

await page.goto(`${BASE}/payroll`, { waitUntil: "networkidle0" });
txt = await bodyText(page);
assert("payroll runs restricted for Employee", txt.includes("restricted"));

await page.goto(`${BASE}/payslips/PS-2026-12-EMP002`, { waitUntil: "networkidle0" });
txt = await bodyText(page);
assert("another employee's payslip restricted even by direct URL", txt.includes("restricted") && !txt.includes("1 610,00"));
await shot(page, "10-employee-payslip-restricted-desktop");

await page.goto(`${BASE}/filings`, { waitUntil: "networkidle0" });
txt = await bodyText(page);
assert("filings restricted for Employee", txt.includes("restricted"));

await page.goto(`${BASE}/audit`, { waitUntil: "networkidle0" });
txt = await bodyText(page);
assert("audit log restricted for Employee", txt.includes("restricted"));

/* ------------------------------- mobile ------------------------------- */
const mobCtx = await browser.createBrowserContext();
const mob = await mobCtx.newPage();
await mob.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await loginAs(mob, "Saeed Sharifzadeh");
await shot(mob, "11-my-space-mobile");
await signOut(mob);
await loginAs(mob, "Shervin Fallahdoust");
const mobRun = await buildLockedRun(mob);
await mob.goto(`${BASE}/filings`, { waitUntil: "networkidle0" });
await clickText(mob, "Generate GPM313 + SAM");
await sleep(600);
await shot(mob, "12-filings-mobile");
void mobRun;

await browser.close();
console.log(failures === 0 ? "ALL ASSERTIONS PASSED" : `${failures} ASSERTION(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
