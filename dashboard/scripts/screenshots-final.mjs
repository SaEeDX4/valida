/* Final brand-audit screenshot tour: every screen at desktop (1440),
   key screens at mobile (390). Production build must be running on :3100. */
import puppeteer from "puppeteer";
import fs from "node:fs";

const BASE = "http://localhost:3100";
const OUT = new URL("../screenshots-final/", import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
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
async function go(page, path) {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
}

const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

/* ------------------------------ desktop ------------------------------ */
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await go(page, "/login");
await shot(page, "01-login-desktop");
await loginAs(page, "Shervin Fallahdoust");
await shot(page, "02-dashboard-desktop");
await go(page, "/employees");
await shot(page, "03-employees-desktop");
await go(page, "/employees/EMP001");
await shot(page, "04-employee-detail-desktop");
await go(page, "/payroll");
await shot(page, "05-payroll-runs-desktop");
/* open the seeded run detail */
await page.evaluate(() => {
  const a = [...document.querySelectorAll("a")].find((x) => x.getAttribute("href")?.startsWith("/payroll/RUN-"));
  if (a) a.click();
});
await sleep(900);
await shot(page, "06-payroll-run-detail-desktop");
await go(page, "/payslips");
await shot(page, "07-payslips-desktop");
await go(page, "/payslips/PS-2026-12-EMP002");
await shot(page, "08-payslip-desktop");
await go(page, "/filings");
await shot(page, "09-filings-desktop");
await go(page, "/leave");
await shot(page, "10-leave-desktop");
await go(page, "/bank");
await shot(page, "11-bank-desktop");
await go(page, "/audit");
await shot(page, "12-audit-desktop");
await go(page, "/settings");
await shot(page, "13-settings-desktop");
await signOut(page);
await loginAs(page, "Saeed Sharifzadeh");
await shot(page, "14-my-space-desktop");

/* ------------------------------- mobile ------------------------------- */
const mobCtx = await browser.createBrowserContext();
const mob = await mobCtx.newPage();
await mob.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await go(mob, "/login");
await shot(mob, "15-login-mobile");
await loginAs(mob, "Shervin Fallahdoust");
await shot(mob, "16-dashboard-mobile");
await go(mob, "/payslips/PS-2026-12-EMP002");
await shot(mob, "17-payslip-mobile");
await go(mob, "/employees");
await shot(mob, "18-employees-mobile");
await signOut(mob);
await loginAs(mob, "Saeed Sharifzadeh");
await shot(mob, "19-my-space-mobile");

await browser.close();
console.log("DONE");
