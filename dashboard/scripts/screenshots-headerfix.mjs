/* Header-fix screenshot tour: mobile chrome (390) for login/home/bank/
   payroll/employees + drawer & palette states, desktop (1440) home/bank.
   Also audits horizontal overflow on EVERY route at 390px.
   Production build must be running on :3100. */
import puppeteer from "puppeteer";
import fs from "node:fs";

const BASE = "http://localhost:3100";
const OUT = new URL("../screenshots-headerfix/", import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function shot(page, name) {
  await sleep(700);
  await page.screenshot({ path: `${OUT}${name}.png` });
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
async function loginAs(page, namePart) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await clickText(page, namePart);
  await page.waitForFunction(() => location.pathname === "/", { timeout: 10000 });
}
async function go(page, path) {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
}
async function overflow(page, label) {
  const r = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
    bw: document.body.scrollWidth,
  }));
  const bad = r.sw > r.iw + 1 || r.bw > r.iw + 1;
  console.log(`overflow ${label}: scrollWidth=${r.sw} body=${r.bw} inner=${r.iw} ${bad ? "*** OVERFLOW ***" : "ok"}`);
  return bad;
}

const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

/* ------------------------------- mobile ------------------------------- */
const mp = await browser.newPage();
await mp.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await go(mp, "/login");
await shot(mp, "01-login-mobile");
await loginAs(mp, "Shervin Fallahdoust");
await shot(mp, "02-home-mobile");
await overflow(mp, "home");
/* drawer open */
await mp.click('button[aria-label="Open navigation"]');
await shot(mp, "03-drawer-mobile");
await mp.mouse.click(356, 420); /* tap the scrim, right of the 280px drawer */
await sleep(300);
/* palette (full-screen search) open */
await mp.click('button[aria-label="Search or command"]');
await shot(mp, "04-palette-mobile");
await mp.keyboard.press("Escape");
await sleep(300);
await go(mp, "/bank");
await shot(mp, "05-bank-mobile");
await overflow(mp, "bank");
await go(mp, "/payroll");
await shot(mp, "06-payroll-mobile");
await overflow(mp, "payroll");
await go(mp, "/employees");
await shot(mp, "07-employees-mobile");
await overflow(mp, "employees");
/* every remaining route: overflow audit only */
for (const [path, label] of [
  ["/payslips", "payslips"], ["/filings", "filings"], ["/leave", "leave"],
  ["/audit", "audit"], ["/settings", "settings"], ["/employees/EMP001", "employee-detail"],
  ["/payslips/PS-2026-12-EMP002", "payslip-detail"],
]) {
  await go(mp, path);
  await overflow(mp, label);
}
/* a payroll run detail too */
await go(mp, "/payroll");
await mp.evaluate(() => {
  const a = [...document.querySelectorAll("a")].find((x) => x.getAttribute("href")?.startsWith("/payroll/RUN-"));
  if (a) a.click();
});
await sleep(900);
await overflow(mp, "run-detail");
await mp.close();

/* ------------------------------- desktop ------------------------------ */
const dp = await browser.newPage();
await dp.setViewport({ width: 1440, height: 900 });
await loginAs(dp, "Shervin Fallahdoust");
await shot(dp, "08-home-desktop");
await go(dp, "/bank");
await shot(dp, "09-bank-desktop");
await dp.close();

await browser.close();
console.log("done");
