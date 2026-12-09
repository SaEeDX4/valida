# Valida Management Dashboard & Payroll System — Phase 1 MVP Build Report

**Built:** 2026-12-08/09 · **Location:** `~/workspace/valida-dashboard/` (local build workspace only — see §7, this is **not** a separate repository) · **Status:** working, verified end-to-end in a real browser.

---

## 1. What was built

A complete, runnable Phase 1 MVP of the approved proposal:

| Area | What exists |
|---|---|
| **Payroll engine** | Pure TypeScript module (`src/lib/payroll/`) — versioned Tax Rule Register (LT-2026 v1.0, data with sources, not constants in code) + engine implementing progressive GPM (20/25/32% on annual cumulative taxable income), NPD (max €747, formula `747 − 0.49×(gross−1,153)`, only on written request), Sodra employee 19.5% (VSD 12.52 + PSD 6.98) + optional 3% pillar II, employer 1.77% indefinite / 2.49% fixed-term (uncapped), employee Sodra annual ceiling €138,729, expired-rule hard stop. |
| **Login** | Demo role switcher (clearly labelled "Local demo sign-in") for the 4 RBAC roles: Super Admin (Shervin), Finance (Laura), Manager (Tomas), Employee self-service (Saeed). No accountant role exists — by design. |
| **Dashboard home** | KPI cards (headcount, month net pay + total employer cost, next pay date, GPM313/SAM filing countdown), per-employee net-pay bars, cross-border hold alert, Revolut status card, recent audit activity. Figures come from the current run, or a live engine estimate when no run exists. |
| **Employees** | List (masked IBANs, status pills) + detail page (contract, pay basis, NPD/pillar-II, residency, masked IBAN, live monthly calculation card). Viewing a record writes an audit entry. |
| **Payroll runs** | Create run → per-employee gross→net review table with payment references (`PAY-YYYY-MM-EMPxxx`) → **approve with enforced four-eyes** (the creator's Approve button is disabled with an explanation; a different user must approve) → lock (irreversible; corrections via adjustment runs). |
| **Payslips** | List + full legal payslip (LT/EN, Art. 148 fields: earnings, NPD, GPM, VSD/PSD/pillar-II split, net, employer costs, rule version, payment reference) with print / save-PDF view. **Every payslip view is written to the audit log.** Employee role sees only their own payslips. Saeed's payslip is **Held — Cross-Border Unresolved** and labelled illustrative, exactly as the research requires. |
| **Bank page** | Revolut panel honestly labelled **"Not connected — Phase 2"**, the 4-step connection design, and a reconciliation preview explicitly marked "Illustration — not live bank data". No bank data is faked anywhere. |
| **Audit log** | Append-only list (seed history + every real action in the session: logins, run created/approved/locked, employee views, payslip views), with a demo-data reset. |
| **Tax Rules & Settings** | The LT-2026 register rendered read-only with every rate, formula, deadline and its VMI/Sodra source note. |
| **Seed data** | VALIDA, MB · Shervin (MD) · Saeed (EMP001, €30/hr × 32 h/week, Cross-Border — Unresolved) · Laura (Finance Lead, €2,800/mo, NPD + pillar II) · Tomas (€1,500/mo, NPD) · Greta (minimum wage €1,153/mo, fixed-term). |

**UI standard:** deep navy `#0A2A66` + brand blue `#0066FF` + accent `#00B4FF` on a light airy surface, Inter, rounded-2xl cards, soft layered shadows, gradient accents, status pills, polished sidebar + mobile top bar, responsive down to 390 px. All 14 screenshots were inspected by eye; three defects found in review (truncated login text, IBAN wrapping, mobile payslip value wrapping, plus a missing mobile sign-out) were fixed and re-shot.

## 2. Verification evidence

**Unit tests (Vitest) — 18/18 pass**, including every golden case to the cent:

```
 ✓ src/lib/payroll/engine.test.ts (18 tests) 7ms
 Test Files  1 passed (1)
      Tests  18 passed (18)
```

Golden cases covered: the €30/hr × 32 h/week worked example (Gross €4,160.00 · GPM €832.00 · Sodra €811.20 · **Net €2,516.80** · employer €73.63 · total €4,233.63); NPD case €1,500 → NPD €576.97, GPM €184.61, **Net €1,022.89** (and €907.50 without a written NPD request); minimum wage €1,153 → Net €846.96; 25%-band month (€1,250.00 on €5,000 with €90k YTD), 32%-band month, band-straddle month (€450.00), annual tax on €108,000 (€22,838.13); pillar II (+3% → Net €1,150.00 on €2,000); Sodra ceiling (base €729 → €142.15); fixed-term employer rate (€49.80 on €2,000); NPD taper edges.

**Production build:** `npm run build` passes — 11 routes, TypeScript strict, no errors.

**Browser verification:** the production server was driven through the complete real flow with headless Chrome — login as MD → dashboard → employees → employee detail → create run → sign out → login as Finance → approve (four-eyes) → lock → payslips → payslip view → bank → audit → tax rules — and the audit log confirms each step was recorded, including `PAYSLIP_VIEWED`. Run totals cross-checked by hand: Gross €9,613.00 · GPM €1,657.81 · Sodra (ee) €1,958.54 · **Net €5,996.65** · Sodra (er) €178.45 · Total cost €9,791.45.

**Screenshots** (`screenshots/`): login, dashboard, employees, employee detail, payroll run (calculated + locked), payslips, payslip, bank, audit, tax rules at 1440 px; login, dashboard, payslip at 390 px.

## 3. How to run it

```bash
cd ~/workspace/valida-dashboard
npm install        # first time only
npm test           # payroll engine tests (18)
npm run build      # production build
npm run start      # → http://localhost:3100
# or development mode:
npm run dev        # → http://localhost:3100
```

Open http://localhost:3100, pick a role on the demo login. To see four-eyes approval: create a run as Shervin, sign out (sidebar), sign in as Laura, open the run, Approve → Lock. State persists in the browser (localStorage); "Reset demo data" on the Audit page restores the seed.

## 4. What is demo vs real

**Real (production-grade logic, reusable as-is):** the entire payroll engine and rule register (`src/lib/payroll/` — pure, framework-free, DB-agnostic, fully tested); all page designs and components; the RBAC role model; the four-eyes rule; the audit event model; payslip content/layout.

**Demo (local verification only, clearly labelled in the UI):** authentication (role switcher instead of real accounts + MFA); persistence (localStorage store behind a repository-style interface in `src/lib/store.tsx` instead of a server database); seed employees/IBANs are sample data; the bank page is a design preview with **no** connection and **no** simulated live data.

## 5. What remains for Phase 2 (per the approved proposal)

1. Real authentication with mandatory MFA (passkey/TOTP), server-side sessions.
2. Server database for the payroll subsystem (own DB/keys/logs/backups, EEA hosting), hash-chained audit log.
3. Revolut Business API — read-only connection, webhooks, three-way auto-reconciliation, exception queue (design already on the Bank page).
4. Statutory file generation (GPM313 FFData XML, SAM) from locked run figures; employee self-service hardening; leave management.
5. Independent penetration test before the first real salary runs through the system.
6. Open management items from the research: confirm Saeed's cross-border tax/social-security regime (his payslip stays held until then); confirm Revolut plan tier (API needs Grow+); name the authorised VMI/Sodra signatory.

## 6. Deviations from the research — with reasons

- **Stack for the local build:** research recommends Next.js + PostgreSQL. The local MVP uses Next.js + a localStorage-backed repository store (explicitly allowed in the brief) so the build is verifiable with zero infrastructure. The engine and UI are untouched by this choice; only `src/lib/store.tsx` changes at integration.
- **Average-month hours:** the research's worked example displays 138.67 h but totals €4,160.00 — that figure comes from the *unrounded* average (32 × 52 ÷ 12 = 138.666… h). The engine computes gross from the unrounded value (documented in code); rounding hours first would overstate gross by €0.10. A test locks this behaviour.
- **GPM313/SAM file generation** is Phase 2 scope in the roadmap; the MVP shows the deadlines and countdown but does not yet emit FFData XML.

## 7. Repository & integration — OWNER DECISION (Saeed, 2026-12-08)

**There is NO separate repository for this dashboard.** It will live in the **existing Valida website repository** — the repo whose scope already covers the public website, careers, the admin console and the API. This folder (`~/workspace/valida-dashboard/`) is only a local build workspace; nothing here is a standalone project, and no GitHub remote is to be created for it.

**How this build maps into the existing repo:**

- **Placement:** all dashboard code already lives under one self-contained tree (`src/app/*` routes, `src/components/*`, `src/lib/*`) with no assumptions about the host site's internals — it drops into the existing repo as a single module/app directory (e.g. `dashboard/` or `apps/dashboard/`) without restructuring. The payroll engine (`src/lib/payroll/`) is pure TypeScript with zero framework or database dependencies and can be lifted verbatim into any TypeScript codebase, server or client.
- **Integration points when it lands:** (1) authentication — the host site's existing admin-console auth replaces the demo role switcher, mapping its users onto the four RBAC roles defined here; (2) data layer — `src/lib/store.tsx`'s repository interface is implemented against the host stack's API/database instead of localStorage; (3) routing — the dashboard mounts under the admin area of the existing site (e.g. `/admin/dashboard…`) behind the same access control; (4) styling — the design tokens (navy/blue/accent, Inter, card system) are isolated in Tailwind classes and port directly.
- **Stack note (honest flag):** the existing Valida site is **React + Vite, Express, MongoDB** — not Next.js. This local MVP was built in Next.js (per the research architecture) purely as the fastest verifiable reference implementation. At integration time Saeed chooses one of two routes, **after** seeing and approving this local build:
  - **Option A — embedded app:** keep this Next.js app as a self-contained app inside the same repo (monorepo-style folder), served alongside the existing site. Fastest path; keeps the verified build byte-for-byte; adds a second runtime to operate.
  - **Option B — port into the existing stack:** re-implement the UI as React+Vite routes in the existing app, with the payroll engine (unchanged, pure TS) running in the Express API and data in MongoDB. One runtime, one stack to maintain; costs a UI port (components are standard React + Tailwind, so this is mechanical, and the engine/tests carry over untouched).
  - Either way, the payroll engine, its golden tests, the rule register, the page designs and the audit/RBAC models — the parts that carry the risk — are preserved. The decision is Saeed's, at integration time; nothing in this local build pre-commits it.

---

## 8. Brand alignment (2026-12-09) — official Valida brand applied

The Phase 1 UI originally used an invented palette (navy `#0A2A66` / blue `#0066FF` / cyan `#00B4FF`, Inter, and a hand-drawn "bars" glyph). Per Saeed's order — *UI colours must match Valida's own website and follow the official Valida logo* — the dashboard was fully re-skinned to the **official Valida brand package** (Brand Application Manual v2.0 FINAL LOCKED + AI Website Handoff Pack v1.1). The locked Brand Manual is the authority; the handoff pack is implementation guidance. No invented brand colours remain anywhere in the app.

**Tokens applied** (verbatim from `VALIDA_Web_Tokens_v1.1.css`, also registered as Tailwind theme colours in `globals.css`):

| Token | Value | Use in the dashboard |
|---|---|---|
| `--valida-canvas` | `#05070A` | App background everywhere |
| `--valida-surface-1` | `#0E151D` | Cards, sidebar, login panel |
| `--valida-surface-2` | `#121B25` | Raised panels (login role rows, user card, settings header) |
| `--valida-surface-3` | `#16212D` | Inner panels, table headers, tiles, hover fills |
| `--valida-text-primary` | `#F4F7FA` | Headings, values, primary text |
| `--valida-text-secondary` | `#B6C0CC` | Body/secondary text, inactive nav |
| `--valida-text-muted` | `#7E8997` | Captions, labels, meta text |
| `--valida-border` | `#BED2E6` | Borders/dividers/rings at low alpha (10–25%) on dark |
| `--valida-accent` | `#087EF7` | Primary buttons, active states, net-pay figures, focus outline |
| `--valida-link` | `#66B3FF` | Links, active nav icon, gradient end |
| `--valida-success` | `#39C993` | Approved/issued/matched states |
| `--valida-warning` | `#E8B34D` | Held / not-connected / cross-border states |
| `--valida-danger` | `#FF667C` | Error states |

Legacy `#328FFF` is excluded, per the manual. The old palette (`#0A2A66`, `#0066FF`, `#00B4FF`, `#F5F8FF`, Tailwind slate/emerald/amber/rose scales) was removed by a systematic mapping plus hand-finishing of the shell, login, shared UI components and payslip; a final grep confirms zero occurrences outside the paper document (where only official tokens are used — see below).

**Logo usage.** The approved original masters are used **intact** — never redrawn, recoloured, stretched, cropped, or given a tagline (the invented "bars" glyph and the text-set "VALIDA" wordmarks were deleted):
- `public/brand/valida-logo-white.png` — byte-identical copy of `VALIDA_Logo_White_BlueV_No_CyberSecurity_2x.png` (md5 verified against the master). Shown in the desktop sidebar (68 px high, clear space around it, "Management Console" as a separate UI caption below), the mobile top bar (40 px), the login screen (104 px) and the loading screen.
- `public/brand/valida-logo-black.png` — byte-identical copy of the black master, used on the payslip paper (below).
- Because the master is a stacked lockup (shield over wordmark), it is always shown complete at a sensible height; no wide lockup was fabricated.

**Fonts.** Self-hosted from the supplied package (`public/fonts/`), no Google Fonts: **Space Grotesk** for headings/display, **IBM Plex Sans** for body/UI/tables, loaded via `@font-face` in `globals.css` (the package's Space Grotesk folder ships the Regular weight; IBM Plex Sans ships Regular/Medium/SemiBold — the regular IBM file is `IBMPlexSans-Regular.woff2`). The previous `next/font/google` Inter dependency is removed.

**Payslip decision.** A payslip is a printed legal document, so the payslip view deliberately stays a **light "paper" sheet on the dark canvas** — the contrast is desirable and matches how document viewers behave. Its branding is fully official: the **black logo master** in the header, an **accent `#087EF7` rule** under the header, brand canvas `#05070A` as the document ink, muted `#7E8997` for document meta text, `#BED2E6` tints for the info boxes/dividers, and a canvas-black net-pay band. Print CSS forces exact colour reproduction for the sheet.

**Functionality untouched.** The payroll engine, rule register, store, RBAC/four-eyes flow and audit logging are unchanged — this was a presentation-layer rebrand only.

**Verification after rebrand:**
- `npm test` — **18/18 pass** (identical golden results, incl. Net €2,516.80 for the €30/hr × 32 h/week case).
- `npm run build` — **passes**, 11 routes, strict TypeScript.
- Full browser drive-through re-run against the production build; **14 screenshots** in `screenshots-brand/` (same set as §2, at 1440 px + 390 px), each inspected by eye. Two defects found and fixed before delivery: (1) an unlayered `a { color }` brand rule was overriding Tailwind text utilities and tinting all sidebar nav labels link-blue — element styles were moved into `@layer base` so utilities win; (2) on mobile the stacked logo master appeared twice (sidebar header + top bar) and took excessive vertical space — the sidebar brand header is now desktop-only and the mobile top bar carries the logo alone. Re-shot and re-inspected after the fixes.
- Result: the dashboard now presents as the same company as cybervalida.com — dark canvas, layered surfaces, one restrained blue accent, official shield-V logo and typography.


---

## 9. Phase 2 — statutory filings, leave management, employee self-service (2026-12-09)

Three modules added on top of the Phase 1 MVP, same brand, same store, same quality bar. Local build only — no git, no deployment.

### 9.1 Statutory filings — GPM313 + SAM (`src/lib/filings.ts`, `/filings`)

- **Generation is locked-run-only, enforced in the data layer, not just the UI:** `buildGpm313Data` / `buildSamData` throw unless `run.status === "locked"`. The figures are read from the locked run's own lines — the filings can never drift from the payslips. Unit tests prove both the totals and the refusal for `calculated` and `approved` runs.
- **Downloads:** FFData-style XML generated in the browser from the exact run figures (per-employee lines + totals; the seeded December run yields GPM313 gross €9,613.00 / GPM €1,657.81 and SAM employee €1,958.54 / employer €178.45 / insured income €9,613.00 — asserted to the cent against `runTotals`, and the XML's own line values are parsed back and summed to the XML total in tests).
- **⚠️ FFData caveat (also shown in the UI and embedded as a comment inside every generated XML file):** *"Format per researched FFData structure — final schema validation is a go-live task."* The XML is faithfully structured per the researched FFData fields (agent2 report §5); it has **not** been validated against the official VMI/Sodra XSD and must not be represented as officially accepted. The payer block carries a clearly-labelled demo company code (`DEMO-CODE-000`) until the real registration data is entered at go-live.
- **Status flow with the honesty boundary kept:** Generated → Uploaded → Accepted (receipt No. required). The page states in writing that "generated" never means "submitted" — submission is the MD's act in EDS/EDAS with a qualified e-signature; only the recorded official receipt proves the obligation was met. Transitions are one-step-only (no skipping), and every step is audit-logged (`FILING_GENERATED`, `FILING_UPLOADED`, `FILING_ACCEPTED`).
- **Deadline:** 15th of the following month with a live countdown (overdue state included). **Payment instructions:** copy-ready blocks for Revolut — VMI (payment code 1311, amount = GPM total) and Sodra (amount = employee + employer contributions, €2,136.99 for December), labelled "payment itself stays manual".

### 9.2 Leave management (`src/lib/leave.ts`, `/leave`)

- Types: annual / sick / unpaid. Balances per employee against the researched 20-working-day statutory minimum (labelled in the UI as the statutory minimum — individual contracts can grant more): used = approved annual days in the year, pending shown separately and never deducted, remaining = entitlement − used.
- **Decision rule enforced in pure logic and tested:** a request can be decided only while pending, only by Super Admin / Finance / Manager, and **never by the requesting employee** (`canDecideLeave`; the store throws a specific error on self-decision). Employees create requests for themselves; admins may file on behalf — the decision rule is unchanged either way.
- Approved annual leave appears on the employee detail page and as a "Leave in this period" note on the payroll run. **No automatic pay change in this phase** — labelled in three places (Leave page banner, run note pill "Noted only — pay unchanged in this phase", employee detail) so the note can never be mistaken for a calculation.
- Every step audit-logged (`LEAVE_REQUESTED`, `LEAVE_APPROVED`, `LEAVE_REJECTED`). Seeds: 3 requests in different states — Laura annual 21–23 Dec **approved**, Saeed sick 7–8 Dec **approved**, Tomas annual 28–31 Dec **pending** (decidable in the demo).

### 9.3 Employee self-service — "My space"

- The Employee role's home is now **My space**: own latest payslip (with the cross-border Held banner for Saeed), own leave balance + requests, own contract summary (masked IBAN), own payment history from approved/locked runs. It is built exclusively from the signed-in user's own `employeeId`.
- **Restriction is enforced per page, not just by hiding nav:** the sidebar hides Employees / Payroll Runs / Filings / Bank / Audit Log for the Employee role, and each of those pages renders a lock-card "restricted" state for the role; another employee's record and **another employee's payslip are blocked even by direct URL** (and a blocked payslip view writes no audit entry). The Payslips list for an employee contains only their own payslips.
- **Verified by scripted drive-through** (`scripts/screenshots-phase2.mjs`, 17 assertions, all passing): as Saeed, My space contains his own net (€2,516.80) and **none** of the other employees' surnames, IDs, individual figures or company totals; `/employees`, `/payroll`, `/filings`, `/audit` render restricted; `/payslips/PS-2026-12-EMP002` (Laura's payslip, direct URL) renders restricted and leaks no figure.

### 9.4 What is real vs demo in Phase 2

- **Real (engine-grade logic, unit-tested):** filing data builders + XML serialisation, the locked-run guard, the status state machine, deadline computation, payment-instruction amounts, leave working-day/balance/decision logic, role restrictions.
- **Demo (unchanged Phase 1 honesty):** localStorage persistence, demo role switcher instead of real authentication, demo company code in the XML payer block, no connection to EDS/EDAS (submission stays the MD's manual act, by design of the honesty boundary), leave entitlement fixed at the 20-day statutory minimum (per-contract entitlements are a go-live data task).
- **One correctness fix found by the new tests:** `runTotals` now rounds each accumulator to cents — previously raw float sums (e.g. €178.45000000000002) could disagree with the cent-exact filing totals by a fraction of a cent. Engine figures themselves are unchanged (all 18 golden tests pass identically).

### 9.5 Verification (Phase 2)

- `npm test` — **38/38 pass** (18 Phase 1 engine golden tests unchanged + 9 filings + 11 leave):

```
 ✓ src/lib/leave.test.ts (11 tests)
 ✓ src/lib/payroll/engine.test.ts (18 tests)
 ✓ src/lib/filings.test.ts (9 tests)
 Test Files  3 passed (3)   Tests  38 passed (38)
```

- `npm run build` — **passes**, 13 routes (added `/filings`, `/leave`), strict TypeScript.
- **Drive-through:** `scripts/screenshots-phase2.mjs` against the production build — full flow (create run → approve → lock → generate filings → upload → record acceptance with receipt `EDS-2026-000123` → create leave request via the form → approve Tomas's pending request as Laura → My space + restriction checks as Saeed), **17/17 assertions passed**; 12 screenshots in `screenshots-phase2/`, each inspected by eye. Two defects were caught by this process and fixed before delivery: (1) the first script run approved the wrong leave request (the script clicked the first "Approve" on the page, which belonged to the just-created request) — the script now targets the specific request row and asserts on that row, and the screenshot confirms Tomas's request approved by Laura with his balance moved pending → used; (2) the filings payment-instructions header icon could shrink/clip on a 390 px viewport — header now wraps with a non-shrinking icon, re-shot and re-inspected.
