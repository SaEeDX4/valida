/* Supplementary final-tour shots with a real locked run in place:
   run detail (locked), populated payslips list, the payslip paper sheet
   and generated filings — overwriting the empty-state captures of the
   same filenames in screenshots-final/. */
import puppeteer from "puppeteer";

const BASE = "http://localhost:3100";
const OUT = new URL("../screenshots-final/", import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function shot(page, name) {
  await sleep(800);
  await page.screenshot({ path: `${OUT}${name}.png`, fullPage: true });
  console.log("shot:", name);
}
async function clickText(page, substr, tag = "button") {
  const ok = await page.evaluate((s, t) => {
    const el = [...document.querySelectorAll(t)].find((b) => b.textContent.includes(s));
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

const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });

await loginAs(page, "Shervin Fallahdoust");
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
await sleep(600);
await page.goto(`${BASE}/payroll`, { waitUntil: "networkidle0" });
await shot(page, "05-payroll-runs-desktop");
await page.goto(`${BASE}${runPath}`, { waitUntil: "networkidle0" });
await shot(page, "06-payroll-run-detail-desktop");
await page.goto(`${BASE}/payslips`, { waitUntil: "networkidle0" });
await shot(page, "07-payslips-desktop");
await page.goto(`${BASE}/payslips/PS-2026-12-EMP002`, { waitUntil: "networkidle0" });
await shot(page, "08-payslip-desktop");
await page.goto(`${BASE}/filings`, { waitUntil: "networkidle0" });
await clickText(page, "Generate GPM313 + SAM");
await sleep(700);
await shot(page, "09-filings-desktop");

/* Mobile context has its own localStorage — build the locked run there too. */
const mobCtx = await browser.createBrowserContext();
const mob = await mobCtx.newPage();
await mob.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await loginAs(mob, "Shervin Fallahdoust");
await mob.goto(`${BASE}/payroll`, { waitUntil: "networkidle0" });
await clickText(mob, "run");
await mob.waitForFunction(() => location.pathname.startsWith("/payroll/RUN-"), { timeout: 10000 });
const mobRunPath = await mob.evaluate(() => location.pathname);
await signOut(mob);
await loginAs(mob, "Laura Petrauskaitė");
await mob.goto(`${BASE}${mobRunPath}`, { waitUntil: "networkidle0" });
await clickText(mob, "Approve run");
await sleep(500);
await clickText(mob, "Lock run");
await sleep(600);
await mob.goto(`${BASE}/payslips/PS-2026-12-EMP002`, { waitUntil: "networkidle0" });
await shot(mob, "17-payslip-mobile");

await browser.close();
console.log("DONE");
