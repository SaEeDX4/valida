# VALIDA — Official UI/UX & Brand Reference

**This folder is the single source of truth for all Valida website and dashboard UI/UX work.**
No colour, logo, font or layout decision may be invented outside this reference.

- **Brand Owner:** Shervin Fallahdoust — final authority for brand policy, logo masters, exceptions and public release decisions.
- **Package:** Final Website Handoff Package, release 2026-12-03, prepared for Saeed (website implementation handoff).
- **Placed in this repository:** 2026-12-08, after a full audit (see `AUDIT-NOTES.md`).

## Precedence (from the package's own README_FIRST.txt)

1. **The locked Brand Manual v2.0 FINAL** and the approved original logo/font assets define the brand identity. Nothing overrides them.
2. **The AI Website Handoff Pack v1.1** translates the identity into website implementation guidance (design tokens, CSS tokens, build instructions). It must never override the Brand Manual.
3. Where website content, service details, contact information, claims or functionality are not explicitly approved or supplied, **do not invent or publish them** — raise them as open questions for the Brand Owner.

## Contents

| Folder | What it is |
|---|---|
| `01-brand-manual/` | The canonical Brand Application Manual v2.0 FINAL LOCKED — **145 pages**, including the approved website sitemap page — plus the package `README_FIRST.txt`. |
| `02-brand-asset-repository/` | The complete Brand Asset Repository, extracted in full (233 files): logo masters, fonts, templates, governance and release records, archive. Its own `README.md` inside is part of the locked release — read `AUDIT-NOTES.md` here for two version notes about it. |
| `03-ai-website-handoff/` | The AI Website Handoff Pack v1.1, extracted in full: design tokens (JSON), CSS tokens, logo masters, web fonts, wireframe, build instructions. Its internal `HANDOFF_PACK_MANIFEST.json` hashes were verified 16/16 at placement. |
| `archives/` | How the two original ZIP archives are represented (see below). |
| `MANIFEST.sha256` | SHA-256 and size of every file in this folder as staged at placement. Verify any file against it. |
| `AUDIT-NOTES.md` | The pre-placement audit: what was checked, the inconsistencies found in the received package, and what was (and was not) changed. |

## Quick tokens (authoritative values live in `03-ai-website-handoff/`)

- Canvas `#05070A` · Surfaces `#0E151D / #121B25 / #16212D` · Text `#F4F7FA / #B6C0CC / #7E8997` · Border `#BED2E6` · Accent `#087EF7` · Link `#66B3FF` · Success `#39C993` · Warning `#E8B34D` · Danger `#FF667C`
- Legacy `#328FFF` is **excluded** from active UI (kept in the token file only as `legacy_not_for_active_ui`).
- Fonts: **Space Grotesk** (display) + **IBM Plex Sans** (body/UI). IBM Plex Sans Condensed is supplementary, not a primary family.
- Logo: use only the approved original masters (white master on dark, black master on light). **Never** redraw, recolour, distort, crop or add a tagline. The SVG / vector-PDF files are traced derivatives and are **not** certified production vectors.

## Size & placement note (read this before assuming something is missing)

The received package is ~197 MB. Almost all of that bulk is **ten ~22 MB copies/versions of the Brand Manual PDF** (current, working and archived versions across the components).

- All text, token, font, logo, template and governance files are committed here in full.
- The ten large Brand Manual PDFs exceed what the GitHub API placement route accepts per file, so they are **represented by their SHA-256 hashes in `MANIFEST.sha256`** (paths under `01-brand-manual/`, `02-brand-asset-repository/…/BRAND_MANUAL/` and `03-ai-website-handoff/…/LOCKED_BRAND_MANUAL_v2.0_FINAL.pdf`). The canonical current manual is the 145-page file listed in `01-brand-manual/` in the manifest.
- The two original ZIP archives are likewise represented by hash in `archives/README.md`; their extracted trees are committed here in full.
- The original files are retained unchanged in the received package held by Saeed. If these PDFs are later moved here via Git LFS or a direct git push, update this note and the manifest accordingly.

Nothing in the locked brand content itself was altered during placement. All changes were organisational (this README, the manifest, audit notes and folder naming).
