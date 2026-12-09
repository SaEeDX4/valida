/* v2 full drive-through: every flow + screenshots of every screen.
   Production build must be running on :3100. Fresh browser profile = fresh
   localStorage seed (storage key valida-dashboard-v2). */
import puppeteer from "puppeteer";
import fs from "node:fs";

const BASE = "http://localhost:3100";
const OUT = new URL("../screenshots-v2/", import.meta.url).pathname;
const DL = `${OUT}downloads/`;
fs.mkdirSync(DL, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;

async function shot(page, name) {
  await sleep(700);
  await page.screenshot({ path: `${OUT}${name}.png`, fullPage: true });
  console.log("shot:", name);
}
async function step(name, fn) {
  try { await fn(); console.log("ok:", name); }
  catch (e) { failures++; console.log("FAIL:", name, "—", e.message); }
}
async function clickText(page, substr, tag = "button") {
  const ok = await page.evaluate((s, t) => {
    const el = [...document.querySelectorAll(t)].find((b) => b.textContent.trim().includes(s) && b.offsetParent !== null);
    if (el) { el.click(); return true; }
    return false;
  }, substr, tag);
  if (!ok) throw new Error(`click failed: ${substr}`);
}
async function signOut(page) {
  await page.click('button[aria-label="Account menu"]');
  await sleep(400);
  await clickText(page, "Sign out");
  await page.waitForFunction(() => location.pathname === "/login", { timeout: 10000 });
}
async function loginAs(page, namePart) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await clickText(page, namePart);
  await page.waitForFunction(() => location.pathname === "/", { timeout: 10000 });
  await sleep(500);
}
async function go(page, path) {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
  await sleep(400);
}

const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
// Allow CSV downloads into screenshots-v2/downloads
const cdp = await page.createCDPSession();
await cdp.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: DL });

/* ------------------------------ login + home ------------------------------ */
await go(page, "/login");
await shot(page, "01-login-desktop");
await step("login as Shervin", () => loginAs(page, "Shervin Fallahdoust"));
await shot(page, "02-home-desktop");
await step("notification centre", async () => {
  await page.click('button[aria-label="Notifications"]');
  await sleep(500);
  await shot(page, "03-notifications-desktop");
  await page.keyboard.press("Escape");
  await page.click('button[aria-label="Notifications"]');
});
await step("command palette", async () => {
  await page.keyboard.down("Control");
  await page.keyboard.press("k");
  await page.keyboard.up("Control");
  await sleep(600);
  await page.keyboard.type("bank");
  await sleep(500);
  await shot(page, "04-palette-desktop");
  await page.keyboard.press("Escape");
});

/* ------------------------------ employees ------------------------------ */
await go(page, "/employees");
await shot(page, "05-employees-desktop");
await step("employee blade", async () => {
  await page.evaluate(() => {
    const row = [...document.querySelectorAll("tbody tr")].find((r) => r.textContent.includes("Laura"));
    row?.click();
  });
  await sleep(800);
  await shot(page, "06-employee-blade-desktop");
  await page.keyboard.press("Escape");
});

/* ------------------------------ payroll flow ------------------------------ */
await go(page, "/payroll");
await shot(page, "07-payroll-runs-desktop");
await step("create December run", async () => {
  const clicked = await page.evaluate(() => {
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith("Create") && b.textContent.includes("run"));
    if (btn) { btn.click(); return btn.textContent.trim(); }
    return null;
  });
  console.log("   create button:", clicked);
  if (!clicked) throw new Error("create-run button not found");
  await page.waitForFunction(() => /\/payroll\/RUN-/.test(location.pathname), { timeout: 10000 });
  await sleep(800);
});
await shot(page, "08-run-prepare-desktop");
await step("edit Tomas line (adjustment + reason)", async () => {
  const adj = await page.$('input[aria-label="One-off adjustment for Tomas Kazlauskas"]');
  const rsn = await page.$('input[aria-label="Adjustment reason for Tomas Kazlauskas"]');
  if (!adj || !rsn) throw new Error("adjustment inputs not found");
  await adj.click();
  await page.keyboard.down("Control");
  await page.keyboard.press("a");
  await page.keyboard.up("Control");
  await page.keyboard.press("Backspace");
  await adj.type("100");
  await rsn.type("Year-end bonus per MD decision");
  // click the Apply button in Tomas's own table row
  await page.evaluate(() => {
    const input = document.querySelector('input[aria-label="One-off adjustment for Tomas Kazlauskas"]');
    const row = input?.closest("tr");
    const btn = [...(row?.querySelectorAll("button") ?? [])].find((b) => b.textContent.trim() === "Apply");
    if (!btn) throw new Error("Apply button not found in Tomas row");
    btn.click();
  });
  await sleep(900);
  // verify the recalculation landed: Tomas gross cell must now read 1 600,00 €
  const ok = await page.evaluate(() => document.body.innerText.replace(/[\s\u00A0\u202F]/g, "").includes("1600,00"));
  if (!ok) throw new Error("Tomas gross did not recalculate to €1,600 after Apply");
});
await shot(page, "09-run-prepare-edited-desktop");
await step("to Review", async () => {
  await clickText(page, "Continue to Review");
  await sleep(800);
});
await shot(page, "10-run-review-desktop");
await step("fill all variance notes", async () => {
  // Notes live inside each flagged row's expandable detail — open rows one by one.
  const expanders = await page.$$("tbody button[aria-expanded]");
  let filled = 0;
  for (const btn of expanders) {
    await btn.click();
    await sleep(450);
    const areas = await page.$$('textarea[aria-label^="Variance note"]');
    for (const a of areas) {
      const val = await a.evaluate((el) => el.value);
      if (!val) {
        await a.click();
        await a.type("Explained: confirmed with the MD — starter / contract change in this run, figures verified against the contract.");
        await page.evaluate(() => document.activeElement?.blur());
        filled++;
        await sleep(250);
      }
    }
  }
  console.log("   variance notes filled:", filled);
  if (filled === 0) throw new Error("no variance note textareas found");
});
await shot(page, "11-run-review-notes-desktop");
await step("to Approve step", async () => {
  await clickText(page, "Continue to Approve & fund");
  await sleep(800);
});
await shot(page, "12-run-approve-shervin-blocked-desktop");

/* four-eyes: creator cannot approve — sign out, approve as Laura (Finance) */
await step("sign out + login as Laura", async () => {
  await signOut(page);
  await loginAs(page, "Laura Petrauskaitė");
});
await step("reopen run as Laura", async () => {
  await go(page, "/payroll");
  await page.evaluate(() => {
    const a = [...document.querySelectorAll("a")].find((x) => x.getAttribute("href")?.includes("RUN-2026-12"));
    a?.click();
  });
  await sleep(900);
  await clickText(page, "Continue to Review");
  await sleep(600);
  await clickText(page, "Continue to Approve & fund");
  await sleep(800);
});
await shot(page, "13-run-approve-laura-desktop");
await step("approve run", async () => {
  await clickText(page, "Approve run");
  await sleep(700);
  // dialog confirm (same label, inside the alertdialog)
  await page.evaluate(() => {
    const dlg = document.querySelector('[role="alertdialog"]');
    const btn = [...(dlg?.querySelectorAll("button") ?? [])].find((b) => b.textContent.trim() === "Approve run");
    if (!btn) throw new Error("approve confirm button not found");
    btn.click();
  });
  await sleep(1000);
});
await shot(page, "14-run-approved-desktop");
await step("lock run", async () => {
  await clickText(page, "Lock run & issue payslips");
  await sleep(700);
  await page.evaluate(() => {
    const dlg = document.querySelector('[role="alertdialog"]');
    const btn = [...(dlg?.querySelectorAll("button") ?? [])].find((b) => b.textContent.trim() === "Lock & issue payslips");
    if (!btn) throw new Error("lock confirm button not found");
    btn.click();
  });
  await sleep(1000);
});
await shot(page, "15-run-locked-desktop");

/* ------------------------------ filings ------------------------------ */
await go(page, "/filings");
await shot(page, "16-filings-desktop");
await step("generate December filings", async () => {
  await clickText(page, "Generate GPM313 + SAM from this locked run");
  await sleep(1200);
});
await shot(page, "17-filings-generated-desktop");
await step("GPM313 upload + acceptance", async () => {
  // first "Mark as uploaded" belongs to the newest (December) run card
  await clickText(page, "Mark as uploaded");
  await sleep(800);
  const input = await page.$('input[name="receiptNo"]');
  if (!input) throw new Error("receipt input not found");
  await input.type("EDS-2026-120045");
  await clickText(page, "Record acceptance");
  await sleep(1000);
});
await shot(page, "18-filings-accepted-desktop");

/* ------------------------------ bank ------------------------------ */
await go(page, "/bank");
await sleep(1000);
await shot(page, "19-bank-desktop");
await step("bank Payroll view", async () => {
  await clickText(page, "Payroll");
  await sleep(700);
  await shot(page, "20-bank-payroll-view-desktop");
  await clickText(page, "All transactions");
  await sleep(500);
});
await step("bank tx drawer (Tomas mismatch)", async () => {
  await page.evaluate(() => {
    const inp = document.querySelector('input[aria-label="Search transactions"]');
    if (inp) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      setter.call(inp, "PAY-2026-11-EMP003");
      inp.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await sleep(700);
  await page.evaluate(() => {
    const row = [...document.querySelectorAll("tbody tr")].find((r) => r.textContent.includes("Tomas"));
    row?.click();
  });
  await sleep(900);
  await shot(page, "21-bank-tx-drawer-desktop");
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    const inp = document.querySelector('input[aria-label="Search transactions"]');
    if (inp) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      setter.call(inp, "");
      inp.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await sleep(500);
});
await step("bank account details drawer", async () => {
  await clickText(page, "Details");
  await sleep(800);
  await shot(page, "22-bank-account-details-desktop");
  await page.keyboard.press("Escape");
});
await step("bank CSV export", async () => {
  await clickText(page, "Export CSV");
  await sleep(1500);
  const files = fs.readdirSync(DL);
  console.log("   downloads:", files.join(", ") || "(none)");
  if (files.length === 0) throw new Error("CSV download did not land");
});
await step("bank auth-expired state", async () => {
  await clickText(page, "Demo states");
  await sleep(400);
  await clickText(page, "Simulate: authorisation expired");
  await sleep(700);
  await shot(page, "23-bank-auth-expired-desktop");
  await clickText(page, "Demo states");
  await sleep(400);
  await clickText(page, "Connected (normal)");
  await sleep(500);
});

/* ------------------------------ leave ------------------------------ */
await go(page, "/leave");
await shot(page, "24-leave-desktop");
await step("approve Tomas leave request", async () => {
  await page.evaluate(() => {
    const blocks = [...document.querySelectorAll("div")];
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Approve");
    btn?.click();
  });
  await sleep(1000);
});
await shot(page, "25-leave-decided-desktop");

/* ------------------------------ remaining screens ------------------------------ */
await go(page, "/payslips");
await shot(page, "26-payslips-desktop");
await go(page, "/payslips/PS-2026-12-EMP002");
await shot(page, "27-payslip-detail-desktop");
await go(page, "/audit");
await shot(page, "28-audit-desktop");
await go(page, "/settings");
await shot(page, "29-settings-desktop");

/* ------------------------------ employee self-service ------------------------------ */
await step("sign out + login as Saeed", async () => {
  await signOut(page);
  await loginAs(page, "Saeed Sharifzadeh");
});
await shot(page, "30-my-space-desktop");
await step("employee restriction: /employees", async () => {
  await go(page, "/employees");
  await sleep(600);
  const body = await page.evaluate(() => document.body.innerText);
  if (!/restricted|only|access/i.test(body)) throw new Error("restriction notice not shown");
  await shot(page, "31-restricted-desktop");
});
await step("employee restriction: colleague payslip URL", async () => {
  await go(page, "/payslips/PS-2026-11-EMP002");
  await sleep(600);
  const body = await page.evaluate(() => document.body.innerText);
  if (!/restricted|only|access/i.test(body)) throw new Error("payslip restriction not shown");
});

/* ------------------------------ mobile ------------------------------ */
/* separate browser context = separate localStorage (fresh seed, logged out) */
const mobCtx = await browser.createBrowserContext();
const mob = await mobCtx.newPage();
await mob.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await go(mob, "/login");
await shot(mob, "32-login-mobile");
await step("mobile login as Shervin", () => loginAs(mob, "Shervin Fallahdoust"));
await shot(mob, "33-home-mobile");
await go(mob, "/bank");
await sleep(1000);
await shot(mob, "34-bank-mobile");
await go(mob, "/payroll");
await shot(mob, "35-payroll-mobile");
await go(mob, "/employees");
await shot(mob, "36-employees-mobile");

await browser.close();
console.log(failures === 0 ? "DRIVE-THROUGH: ALL STEPS OK" : `DRIVE-THROUGH: ${failures} STEP(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
