# Valida Management Dashboard — v2 Rebuild Report

**Date:** 2026-12-09 · **Build:** local only (`~/workspace/valida-dashboard/`, Next.js 15.5.29) · **Status: NOT pushed, NOT deployed** — per orders. The live Render service still runs v1.

Spec: `~/workspace/valida-dashboard-v2-research/SYNTHESIS-AND-BUILD-SPEC.md` (synthesis of the four research reports: Apple HIG, Google/Microsoft, fintech benchmark — Linear/Stripe/Mercury/Gusto/Rippling — and the Revolut Business API report).

---

## 1. What the spec decided (summary)

- **Merged design law (14 binding agreements):** 240 px labelled sidebar (navigation only) + 64 px top bar; 4 px grid; 13–14 px desktop body type; one dataset per screen (chart, totals and table always computed from the same filtered rows); every number carries its formula; states are designed, never improvised (loading skeleton / empty / stale / auth-expired); destructive or binding actions confirm through dialogs, never `window.confirm`; feedback via snackbar (4–10 s, no auto-dismiss when an action is offered); demo data is labelled demo everywhere it matters — no fake "connected" state.
- **Where sources differed, the spec chose:** Mercury's filter-bound cashflow (chart recomputes from ledger filters) over static dashboard charts; Gusto's 3-beat payroll (Prepare → Review → Approve & fund) with Rippling's variance discipline; Stripe's formula-breakdown KPIs; the Revolut API-key + Ed25519 read-only model (webhook-first sync) — the legacy OAuth/certificate flow is noted in one line as deprecated.
- **Bank data model:** Revolut-shaped adapter interface (`BankDataAdapter`: accounts / bank-details / transactions) with the demo dataset behind it, so go-live is a configuration change, not a redesign. **Balance law: every balance is computed from transaction legs — opening + Σ completed legs = stated balance, per account, enforced by tests.**

## 2. What changed, per screen

- **Shell** — 240 px sidebar with grouped nav + live badges (pending leave, bank exceptions), 64 px top bar with global search trigger, **Cmd/Ctrl+K command palette** (deep-links to employees, transactions, runs), **notification centre** (filing deadlines, pending approvals, bank sync/exception status, mark-all-read), bank-status chip, user menu. Snackbar system replaces all inline banners.
- **Home** — decision-first: "Needs your attention" queue (leave decision, bank reconciliation exceptions, held payslip), KPI strip with expandable formula breakdowns, December payroll panel, EUR cash mini-chart fed by the bank module, recent-activity feed from the audit log.
- **Employees** — dense filterable/sortable grid (search, status/contract/department filters, pagination), record opens as a blade beside the list (full record at `/employees/[id]`), payslip history with bank-confirmation status, leave history, audit note on view.
- **Payroll runs** — run grid with totals and filing deadlines; **3-step wizard**: Prepare (pre-calculated lines, "what changed since the previous run", editable hours/one-off adjustments — a reason is mandatory and audit-logged), Review (run-vs-previous Δ columns, variance flags ≥5 % with **mandatory written notes**, per-line formula breakdown, J/K keyboard navigation), Approve & fund (validation re-run at the gate: four-eyes — the creator cannot approve; variance notes; active rule set; **funding check against live bank balances**; approval binds the approver to a figures hash; lock issues payslips and releases copy-ready Revolut payment instructions whose references reconcile into the bank ledger).
- **Bank (new centrepiece)** — connection header (honestly labelled *demo dataset*, last-sync, read-only key) with demo-state simulations (connected / stale / authorisation-expired — each with "what happens next" copy); total position strip (per-currency, EUR-converted at stated indicative demo rates); money-in/out month cards; per-account cards with **Details drawer** (copyable IBAN/BIC/sort code/routing, schemes, arrival estimates); **filter-bound cashflow chart** (Mercury pattern — recomputes from the ledger's active filters, per-currency, never silently mixed); **saved views** (built-ins + user views); spreadsheet-grade ledger (66 rows: search, account/type/state/category/date filters, separate Money in / Money out columns, running balance per leg, state pills, bulk select → categorise/export, inline category editing, pagination); **transaction drawer** (fee/FX formula, timeline, linked payroll payment, manual match/unmatch); **payroll reconciliation panel** (expected payouts from all locked runs vs bank: matched / amount mismatch / missing / unmatched bank debit / failed — exceptions stay visible until explained); **CSV export** whose totals reconcile to the on-screen view, written to the audit log. Designed exceptions in the data: Tomas's November salary overpaid by **+€7.00**, and a stray **€1,150.00** debit to an unknown "M. Kazlauskas".
- **Filings** — KPI strip (next open deadline, accepted count, payable on open filings), Generated → Uploaded → Accepted lifecycle with receipt numbers, FFData XML download, copy-ready VMI/Sodra payment instructions; the honesty boundary is printed on the page: *generated ≠ submitted* — submission is the MD's act in EDS/EDAS.
- **Payslips** — dense grid (search + period filter); the payslip itself stays a light paper document, now with a dark "How this net was calculated" formula panel beneath it.
- **Leave** — team balances, status filter chips, request/decide flows with toasts; a decision rule (manager-level, never the requester) enforced.
- **My Space** — employee self-service: own payslip (Saeed's stays **Held — Cross-Border Unresolved**), contract, leave, and payment history with per-payment bank status (Confirmed in the bank / Not yet seen / amount differs…).
- **Audit Log** — read-only grid with search/action/actor filters and a detail drawer. **Tax Rules & Settings** — LT-2026 register with sources, plus the bank go-live checklist card (below).

## 3. Defects found by screenshot inspection — and fixed

1. **Duplicate audit ids → phantom duplicated rows** in a run's history. Root cause: audit ids came from a mutable counter that reset on every page reload while localStorage kept old entries (ids 1001/1002 each used 2–3 times, colliding as React keys). Fixed at the root: ids are now derived from state (max + 1) inside the store; verified — history shows each event exactly once.
2. **False "Matched in bank"** on the December run page (Laura's December pay showed matched because her November payment — same person, same €1,610.00 — matched by counterparty+amount). Fixed: the run page now runs the *same* global reconciliation as the Bank page (all locked runs; a bank payment can satisfy only one expected payment). Regression test added.
3. **Bank ledger footer totals clipped** at the card edge (multi-currency cell) — fixed wrapping; **ledger table overflow** at desktop width — column widths trimmed, Balance column fully visible.
4. **Cashflow bars overflowing their plot** into the card header (stacked in+out segments were scaled per-segment) — rescaled by stack total on Bank and Home charts.

## 4. Verification evidence

- **Tests: 59/59 pass** (4 files) — payroll engine golden tests **untouched** (18), filings (9), leave (11), bank (21: dataset shape, balance law per account, running-balance chaining, pending exclusion, FX position, filter/totals/CSV consistency, reconciliation incl. the two designed exceptions and the false-match regression, adapter contract).
- **Production build passes** — all 13 routes.
- **Full drive-through: ALL STEPS OK** (`scripts/drive-v2.mjs`, headless Chromium against the production build): login → notifications → palette → employee blade → create December run → +€100 adjustment with reason (asserted gross €1,600.00) → 3 variance notes → four-eyes block for the creator → approve + lock as Finance → filings generate → mark uploaded → record acceptance (receipt EDS-2026-120045) → bank views/drawer/details/**CSV download verified on disk** → auth-expired simulation → leave approval → payslips → audit → settings → My Space → role-restriction checks → mobile pass (separate context).
- **Screenshots: 36** in `screenshots-v2/` (31 desktop + 5 mobile), **every one inspected by eye**; defects found are listed in §3 and were fixed and re-shot.
- **Key figures (computed by the tested code):** December run gross €9,613.00 · GPM €1,657.81 · Sodra (ee) €1,958.54 · **net €5,996.65** · employer cost €9,791.45. Bank: 62 transactions / 66 legs; balances EUR Main €54,912.12, EUR Payroll €28,267.75, GBP £11,168.80, USD $22,956.48; **total position €117,367.33**. November bank tax payments equal the November filing totals to the cent (€708.85 GPM + €973.09 Sodra).

## 5. Honest list — demo vs real

**Real (working logic, tested):** the LT-2026 payroll engine and its golden figures; run lifecycle with four-eyes, variance notes, figures hash and funding check; filings generation from locked runs; leave balances/decisions; audit log; the entire bank *logic* (ledger, filters, chart, reconciliation, CSV) operating on the dataset; role restrictions.

**Demo (labelled as such in the UI):** authentication is a role switcher (no real accounts/MFA yet); all data persists in browser localStorage (no server database); **the bank connection is a Revolut-shaped demo dataset — 62 sample transactions, not Valida's real account**; FX rates are indicative demo rates; filing XML follows the researched FFData structure but has **not** been validated against the official VMI/Sodra XSD schemas; company code in the XML payer block is a placeholder (`DEMO-CODE-000`); Saeed's cross-border tax/social-security regime (work from Canada) is unresolved — his payslip is held and his figures illustrative; leave does not yet change pay (stated on the Leave page).

**Demo-fiction note:** Laura's and Tomas's seed start dates were set to 2026-11-02 so the seeded locked November 2026 run is coherent (they are the run's two paid employees; Tomas at his then-salary €1,380).

## 6. Revolut go-live checklist (for management)

1. **Plan:** Revolut Business **Grow or higher** (API access is not in the Free plan) — an admin with full account access upgrades.
2. **Permission:** the person creating the key needs the **Manage API** permission (Owner/Admin by default).
3. **Create the key (Mode A, recommended):** API Console → New API key → name `valida-dashboard` → scope strictly **READ**. No payment scopes are ever requested — the dashboard structurally cannot move money.
4. **Signing key:** generate a **fresh Ed25519 pair** for production; the private key lives only in the server secret store — never in email, chat, or the repo.
5. **IP allowlist + expiry:** allowlist the dashboard server's egress IPs; set the shortest workable expiry (**≤ 12 months**). The Bank page surfaces "Authorisation expired" the day the key stops working.
6. **Webhooks:** register for `TransactionCreated` / `TransactionStateChanged`; a scheduled sync reconciles anything a webhook misses.
7. **Sandbox first, then smoke test:** run the full flow in the Revolut sandbox, then one read-only live sync and one reconciliation pass against a locked run before declaring it live.
8. *Legacy note:* the older OAuth/certificate connection flow is deprecated — new connections use the API-key + Ed25519 model above.

## 7. Not done / next steps (owner decisions)

- No GitHub push and no deployment were made (hard rule). The live Render service still serves v1.
- Production needs: real auth with mandatory MFA, a server database (payroll as its own subsystem), official GPM313/SAM XSD validation, and the §6 checklist executed by an account admin.

## 8. Header fix (2026-12-09) — mobile top area rebuilt to big-brand standard

**Trigger:** the owner reviewed the live build on his phone and rejected the top area: a giant stacked VALIDA lockup band, a horizontally scrolling pill nav, and the search field stacked as a third row — three chrome rows before any content. He directed: shield alone on phone screens, full lockup only on larger screens, top UX fixed properly.

**Research first:** `~/workspace/valida-dashboard-v2-research/agent-header-ux.md` (Apple HIG navigation/tab bars + searching; Material 3 window classes, top app bar, navigation bar/rail/drawer, search; Fluent 2 NavigationView modes + Microsoft suite-header practice; Linear/Stripe/Mercury shipped chrome). The convergent law: a mobile top bar is **one slim row** (menu · small brand symbol · screen title · ≤3 icon actions); a stacked lockup never appears in app chrome; navigation for >5 destinations is a **drawer, never a scrolling pill strip and never a bottom bar**; search on compact widths is an **icon opening a full-screen search view**; desktop top bars carry no logo when a sidebar exists.

**What changed (`src/components/Shell.tsx`, `Palette.tsx`, `ui.tsx`):**
- **Deleted:** the mobile brand band (140 px lockup) and the horizontal pill nav — the two top rows of the owner's screenshot are gone.
- **Mobile top bar (<1024 px), one sticky 56 px row:** menu button (44 px target) → **shield emblem only, 32 px** → page title (truncates, never wraps) → search icon → notification bell with badge → avatar menu. The bank-status chip joins from 768 px (md) up, where it fits.
- **The shield** is the official white master PNG rendered through a CSS window framing exactly its shield region (measured x 580–1218, y 2–756 of the 1792×1136 canvas; a clean empty band separates shield from wordmark). No asset was created, cropped on disk, recoloured or redrawn — and **no emblem-only asset exists in the brand package** (checked `brand-reference/` masters: stacked lockups only, PNG/SVG/PDF). Brand governance: owner-directed by Saeed 2026-12-08, **flagged for Shervin's confirmation** as Brand Owner in BRAND-AUDIT.md §8 (BRAND-005 contemplates an approved shield-only variant at ≥24 px; 32 px complies on size).
- **Navigation drawer:** the menu button opens a 280 px full-height drawer carrying the **same grouped navigation as the sidebar** (same groups, order and live badges), a search entry at its top, the full lockup in its head (a brand surface, at the manual's 140 px provisional floor), and a user footer with sign-out. Closes on scrim tap, Esc, or route change; body scroll locks while open.
- **Search:** below sm (640 px) the palette field leaves the bar entirely — the search icon opens the palette as a **full-screen search view** (M3 compact pattern); the centred modal returns from sm up. The ⌘K/Ctrl+K flow is unchanged.
- **Desktop (≥1024 px): verified unchanged** — sidebar with the full lockup at its audited size, 64 px top bar with title, palette field, bank chip, bell, user menu (re-shot and compared; the only capture anomaly was a tour-script artifact that opened the user menu in one frame, re-shot clean).

**Every screen checked at 390 px:** automated horizontal-overflow audit across all routes (home, bank, payroll, run detail, employees, employee detail, payslips, payslip detail, filings, leave, audit, settings) — **zero page-level overflow everywhere**. Dense tables (payroll runs, employees) scroll inside their own cards, the sanctioned pattern; no other oversized-header or clipped-chrome defects were found. The login screen keeps the full lockup at 280 px — it is the brand moment, not app chrome, and was not part of the complaint.

**Verification:** tests **59/59 pass** (payroll golden tests untouched); production build passes (13 routes). Screenshots in `screenshots-headerfix/` (9: mobile login/home/drawer/palette/bank/payroll/employees + desktop home/bank), produced by `scripts/screenshots-headerfix.mjs` against the production build, **each inspected by eye** — the mobile bar now reads as a real product's chrome (compare the owner's screenshot: three rows → one), and the shield window is pixel-clean (complete shield, blue V stroke, no wordmark bleed). Local only — **not pushed, not deployed** (hard rule); the live Render service still serves the previous build until the owner orders the push.
