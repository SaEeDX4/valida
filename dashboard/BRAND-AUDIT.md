# Brand-Fidelity Audit — Valida Management Dashboard vs the Official Brand Package

**Date:** 2026-12-09 · **Scope:** every screen of the local build (`~/workspace/valida-dashboard/`) audited against the official Valida brand package (`~/workspace/valida-brand-reference/`). **Authority order applied:** Locked Brand Application Manual v2.0 FINAL (145 pp) > AI Website Handoff Pack v1.1 (tokens JSON/CSS) > everything else. **Result:** all deviations found are fixed; tests 38/38 pass; production build passes; 19 final screenshots in `screenshots-final/`, each inspected by eye.

---

## 1. What the package requires (verified from the sources, not assumed)

**Colour (Manual p.4 + tokens JSON/CSS — identical in both).** Exactly 13 tokens: canvas `#05070A`, surfaces `#0E151D / #121B25 / #16212D`, text `#F4F7FA / #B6C0CC / #7E8997`, border `#BED2E6`, accent `#087EF7`, link `#66B3FF`, success `#39C993`, warning `#E8B34D`, danger `#FF667C`. Legacy `#328FFF` is excluded from active UI. Manual, colour section: *"Color communicates hierarchy and state; never use accent or status colors decoratively."*

**Typography (tokens JSON).** Space Grotesk for headings/display at weights **400/500/600 only**; IBM Plex Sans for body/UI/tables at **400/500/600 only**; supplied files mapped explicitly; **"Do not synthesize bold or silently substitute another family"**; IBM Plex Sans Condensed is not a primary typeface. The Handoff CSS names three Space Grotesk files (Regular/Medium/SemiBold) — but the Handoff Pack's own reference assets ship only the Regular file; the Medium/SemiBold web fonts exist in the **locked Asset Repository** (`02_FONTS/SpaceGrotesk/Fonts/WEB/fonts/`).

**Logo (Manual p.97 "BRAND-005" — stated there as the controlling digital standard; p.98–99).**
- Use only the supplied transparent masters, complete artwork, native aspect; white master on dark, black master on light; never stretch/recolour/crop/rebuild/add a tagline; do not separate shield and wordmark; do not crop the lockup to fake a smaller variant — at small sizes use a *separately approved* symbol-only asset (none is shipped in the package).
- **Stacked lockup (the only master shipped): minimum artwork width 280 px**; clear space ≥ ¼ of rendered shield height on every side.
- Other BRAND-005 variants (horizontal header: shield 32 px + ≥8 px clear space; compact: shield 28 px; wordmark-only: ≥96 px; shield-only: ≥24 px height) have **no shipped masters** in either the Handoff Pack or the Asset Repository.
- P.98 gives a *provisional* digital starting point of **140 px width for the full lockup** ("validate before production", test legibility on the actual device) and a print starting point of 28 mm width. P.97 and p.98 are in tension; p.97 labels its own figures "the controlling standard", so 280 px governs where it can physically be met, and the 140 px provisional floor governs constrained UI chrome (see §3).
- No approved favicon export is shipped anywhere in the package (searched both components), so no favicon could be added compliantly.

**Measured master geometry (from the shipped PNG, 1792×1136):** artwork 1640×1092 px inside the canvas (aspect 1.502); shield = top cluster, 755 px = 69.1% of artwork height. Hence for artwork width W: shield height ≈ 0.460·W, required clear space ≈ 0.115·W per side.

**Layout/components (tokens JSON).** The package deliberately does **not** specify breakpoints, gutters, spacing scale, radii, shadows, animation timings or an icon library ("not_specified_do_not_invent"). It does require: status never conveyed by colour alone (labels/icons accompany colour — the app complies), visible keyboard focus (accent outline — present in `globals.css`), form states incl. error/disabled, and responsive reflow on mobile without horizontal page scrolling.

## 2. What already complied (verified, unchanged)

- **Palette purity:** a full sweep of every `.tsx` finds exactly the 13 official hex values and nothing else — no Tailwind palette classes, no legacy `#328FFF`, none of the Phase-1 invented palette (`#0A2A66/#0066FF/#00B4FF`). The only `#328FFF` string in the codebase is the comment in `globals.css` documenting its exclusion.
- Logo masters are byte-identical copies of the shipped files (md5-verified in the Phase-1 rebrand), always complete, never recoloured/cropped; black master on the payslip paper, white on dark.
- Fonts self-hosted from the package; no Google Fonts; no Condensed.
- Focus-visible accent outline, selection colour, status pills always carry text labels + icons (never colour alone).
- Empty states (no runs, no payslips, restricted areas) are designed, on-token, and consistent.

## 3. Deviations found and fixed

### 3.1 Typography — synthesized bold (the largest deviation)
`globals.css` declared Space Grotesk as one Regular file spanning `font-weight: 400 700`, and IBM Plex SemiBold as `600 700`; components used `font-bold` (700) 117 times and `font-extrabold` (800) 9 times — weights the package does not authorize, rendered by browser synthesis for headings, against the explicit rule.
**Fix:** copied `SpaceGrotesk-Medium.woff2` + `SpaceGrotesk-SemiBold.woff2` from the locked Asset Repository into `public/fonts/` (md5-identical to the repository files); `@font-face` now maps exactly 400/500/600 per family to real files; every `font-bold`/`font-extrabold` in the app became `font-semibold` (600 = the real SemiBold file). 147 semibold usages, zero 700/800 remain.

### 3.2 Logo sizes below the manual minimums
Rendered artwork widths before: login ≈156 px, sidebar ≈102 px, loading ≈94 px, mobile top bar ≈60 px, payslip ≈78 px — all below even the p.98 provisional 140 px floor; none met BRAND-005.
**Fix (with the geometry of §1):**
- **Login: artwork 280 px** (img h 104→194 px) — full BRAND-005 compliance, clear space ≥42 px/side on a 390 px phone (≥32 px required). The login is the brand moment of the product; it now carries the mark at its controlling minimum.
- **Sidebar: artwork ≈167 px** (img h 68→116 px) inside a sidebar widened 264→280 px; clear space ≈20 px/side ≥ the ≈19 px the rule computes at this size. Above the p.98 provisional floor; below 280 px, which cannot fit any sidebar (280 px artwork + clear space needs ≈342 px) — see the conflict note in §5.
- **Mobile header:** restructured from a 40 px-tall compact bar (artwork ≈60 px) to a **brand band** carrying the lockup at **artwork 140 px** (the p.98 provisional digital minimum; img h 97 px, clear space ≈118 px/side on a 390 px screen), with the user/sign-out row beneath it. Cropping the lockup or inventing a shield-only variant was not an option — the manual forbids both without an approved asset.
- **Loading screen:** artwork ≈94→140 px (img h 64→97 px).
- **Payslip (print document):** artwork ≈78→121 px wide (img h 54→84 px) — above the p.98 print starting point (28 mm ≈ 106 px at CSS scale); the full print rule (approved export at native resolution + physical proof) is a go-live step.

### 3.3 Links rendered in accent instead of the link token
Nine text links (back-links, "Create run →", "Full audit log →", "See how it will work", "Go to payroll runs →", …) used `text-[#087EF7]`; the token set defines links as `#66B3FF` (also the higher-contrast choice on the dark canvas). **Fix:** all anchors now `text-[#66B3FF]`. Accent remains where it belongs: primary buttons, active states, key figures (net pay), icons in tinted tiles.

### 3.4 Accent-blue text on dark in chips/pills (legibility)
The "blue" pill tone, audit action chips (`PAYROLL_RUN_CREATED` + default) and the dashboard recent-activity chip used `#087EF7` text on near-canvas tints — the lowest-contrast text in the app. **Fix:** text switched to `#66B3FF`, tints/rings unchanged.

### 3.5 Status colours used decoratively (Manual: never)
- **Dashboard KPI cards** cycled per-card gradient accents — surface-3, **success green** (pay date) and **warning amber** (filing deadline) — pure decoration. **Fix:** the `accent` prop is gone; every KPI uses the one brand gradient (accent→link), and KPI values are set in Space Grotesk (`font-display`) for a clearer display hierarchy.
- **Avatars** cycled five gradient treatments including success→accent, link→success and **danger→warning**. **Fix:** one restrained treatment for everyone — deep surface-3→accent blue gradient, brand text colour initials.

### 3.6 Pure white `#FFFFFF` text (not a token)
`text-white` / `hover:text-white` / `hover:bg-white/10` appeared across the shell, buttons, step chips, tiles and the payslip net band. **Fix:** all replaced by the brand text token `#F4F7FA` (and `#BED2E6`/10 hover fills). The only remaining `bg-white` is the payslip paper itself (deliberate, §4).

### 3.7 Rhythm/consistency polish
- Uppercase label letter-spacing varied 0.08/0.10/0.12/0.14/0.18em + two `tracking-wider` — unified to **0.12em** everywhere (19 + 7 usages).
- Login card was the app's only `rounded-3xl` — now `rounded-2xl` like every other card.
- Sidebar user card truncated the signed-in user's name ("Shervin Fallah…") even after widening: the card is restructured — avatar + full name + role on one row, **Sign out** as a labelled row beneath. No truncation at any seeded name.
- Login role rows on mobile truncated names and wrapped the "Super Admin" chip mid-word: the name/chip line now wraps deliberately — full name first, chip intact on its own line at narrow widths; desktop unchanged.
- Payslip header composition (pre-existing, spotted in the brand-phase screenshots): the long Art. 148 caption inside the left flex block forced the "Payslip No." block to wrap and float mid-sheet. Restructured: logo + right-aligned meta block on one row, caption full-width beneath. On mobile the meta block takes its own full-width right-aligned row instead of overflowing the sheet (which had clipped the payslip number at 390 px).
- Employees/Audit table footers: the lock icon was vertically centred against multi-line wrapped text (a stray floating glyph on mobile) — now top-aligned with the first line, with relaxed line-height.

## 4. Deliberately left as-is — with reasons

- **Payslip = light paper sheet on the dark canvas, `bg-white`:** a payslip is a printed legal document; the paper treatment is a deliberate, documented product decision (BUILD-REPORT §8). Its branding is fully official (black master, accent rule, canvas ink, border-token tints, print CSS forcing exact colours).
- **Leave balance bars (success→link gradient):** the bar encodes a quantity — remaining annual-leave days — i.e. state, not decoration; kept and recorded here as a judgement call under the manual's colour rule.
- **`font-mono` for IBANs, payment references, payslip numbers, rule values:** the package ships no monospace family (no IBM Plex Mono in either component), so the system mono is used for tabular identifiers only. Recorded as a package gap, not an invention.
- **Spacing/radii/shadows/icon set:** the package explicitly leaves these unspecified ("do not invent" cuts both ways — it forbids claiming brand authority for them). The app's existing system (8-pt-ish rhythm, rounded-2xl cards, layered soft shadows, stroke icon set) is internally consistent and was kept, with the inconsistencies in §3.7 removed.
- **Brand promise / voice lines** ("Less complexity. More control.") are homepage material in the package; an internal console's shell caption remains the functional "Management Console" label — no marketing copy was invented for it.

## 5. Package conflicts & gaps the owner should know

1. **BRAND-005 (p.97) vs p.98:** the stacked lockup's "controlling" 280 px minimum cannot be met inside application chrome (sidebar/mobile) with the only master shipped, and the manual forbids the usual escape (cropping / unapproved symbol variants). Resolution applied: 280 px where the surface allows (login), the manual's own provisional 140 px floor in chrome, clear-space rule verified numerically at every size. **A Brand-Owner-approved shield-only or horizontal master would close this completely** — recommended as a package addition (BRAND-005 already specifies their geometry; only the artwork is missing).
2. **Handoff Pack font gap:** its CSS references Space Grotesk Medium/SemiBold but its asset folder ships only Regular; the files were taken from the locked Asset Repository (higher authority) — the Handoff Pack should be re-issued with the complete web-font set.
3. **No favicon export** is shipped, although BRAND-005 references one; the app ships without a favicon rather than fabricating one.
4. Task-brief figure "full logo min width 220 px" does not appear in the package; the manual's figures (280 px controlling / 140 px provisional) were used instead.

## 6. Verification

- `npm test` — **38/38 pass** (18 payroll golden, 9 filings, 11 leave; engine and expectations untouched — this pass changed presentation only, plus two Shell/login/payslip layout structures).
- `npm run build` — **passes**, 13 routes, strict TypeScript.
- **Screenshots:** `screenshots-final/` — 19 captures (13 desktop 1440 px incl. populated run/payslip/filings states via a real create→approve→lock flow; 6 mobile 390 px), produced by `scripts/screenshots-final.mjs` + `scripts/screenshots-final-flow.mjs` against the production build. **Every screenshot was inspected by eye**; the defects in §3.7 (user-card truncation, login row wrapping, payslip header composition + mobile overflow, footer icon alignment) were found in those inspections, fixed, and re-shot.
- Final token sweep: the app's `.tsx` colour literals are exactly the 13 official tokens.

## 7. Files changed

`src/app/globals.css` (font faces) · `public/fonts/` (+2 supplied woff2) · `src/components/Shell.tsx` (logo sizes, mobile brand band, sidebar width, user card) · `src/components/ui.tsx` (pill tone, avatar treatment) · `src/components/MySpace.tsx`, `src/app/page.tsx` (KPI unification, chip colour) · `src/app/login/page.tsx` (logo size, radius, role-row wrap) · `src/app/payslips/[id]/page.tsx` (logo size, header composition) · `src/app/audit/page.tsx`, `src/app/employees/page.tsx` (chip colour, footer alignment) · mechanical weight/link/tracking/white-token normalization across all remaining `.tsx` files. No payroll, filings, leave, store or test logic was touched.

## 8. Addendum (2026-12-09) — shield-only mark in the mobile top bar: OWNER-DIRECTED, PENDING BRAND OWNER CONFIRMATION

**What changed.** The mobile app chrome no longer carries the stacked lockup in a brand band (the §3.2 arrangement). The mobile top bar (56 px) now shows **the shield emblem alone at 32 px height**, beside the menu button and page title (see V2-REPORT §8 and `valida-dashboard-v2-research/agent-header-ux.md` for the UX research: Apple HIG / Material 3 / Fluent 2 / Linear–Stripe practice all put a small symbol — never a stacked lockup — in mobile app bars).

**How it is rendered — the artwork is not touched.** No emblem-only asset ships in the package (§1, §5.1), and none was created. The bar renders the **official white master PNG itself**, through a CSS window (`overflow: hidden`) that frames only the shield region of the artwork. Measured on the shipped file (1792×1136): shield artwork occupies x 580–1218, y 2–756, separated from the wordmark by a clean empty band (y 757–876); the window frames exactly x 580–1218 × y 2–756. The master file is byte-identical, un-cropped on disk, un-recoloured, un-redrawn; only the display window differs — the same technique as CSS `object-position` framing of a sprite. The wordmark is never partially shown.

**Governance status — read this before treating it as settled brand practice.**
- This use was **directed by Saeed on 2026-12-08**, after he reviewed the live mobile build and rejected the full-lockup band on phone screens.
- BRAND-005 (Manual p.97) contemplates a **shield-only variant at ≥24 px height** but the package ships no approved artwork for it, and the manual forbids separating shield and wordmark from the stacked master without an approved asset. The CSS-window rendering above is a display technique, not an approved asset, and it does **not** by itself settle the brand question.
- **It is therefore flagged for Shervin Fallahdoust's confirmation as Brand Owner.** If he confirms, the clean long-term resolution remains the one already recommended in §5.1: an officially exported shield-only master added to the package, at which point the CSS window is replaced by that file. If he does not confirm, the fallback is the §3.2 brand band (full lockup at the 140 px provisional floor).
- Size compliance under BRAND-005's own figures: rendered shield height **32 px ≥ the 24 px shield-only minimum**; vertical clear space inside the 56 px bar is 12 px above and below (≈⅜ of shield height, above the ¼ rule).
