# Pre-placement audit notes — 2026-12-08

The complete received package (4/4 files, 196.9 MB, Samsung Quick Share, downloaded and verified 2026-12-08) was audited **before** anything was placed in this repository. Originals are retained unchanged; every fix below is organisational and lives in the placement layer (README, manifest, folder naming), never inside locked brand content.

## Integrity — all passed

- Both ZIP archives (`VALIDA_Brand_Asset_Repository_v2.22_SITEMAP_INTEGRATED.zip`, `VALIDA_AI_Website_Handoff_Pack_v1.1.zip`) pass full CRC testing.
- All 24 PDFs parse (including all Brand Manual versions). All DOCX/PPTX/XLSX files are valid Office packages.
- All 124 font files are valid: 118 parsed with fontTools (WOFF2/WOFF/TTF/OTF), 6 legacy EOT files carry correct EOT headers.
- All PNG/JPG images verify.
- The handoff pack's own `HANDOFF_PACK_MANIFEST.json` was re-verified: **16/16 SHA-256 hashes and sizes match** the extracted files.
- Design tokens: the JSON token file and the CSS token file agree on **all 13 active colours**; the 14th JSON entry is the legacy `#328FFF`, explicitly marked `legacy_not_for_active_ui` in both.
- Logo masters are byte-identical across the handoff pack and the asset repository (SHA-256 `69649a14…` black, `856ac03d…` white).
- Safety scan: no credentials, secrets, private keys, `.env` files or personal email addresses anywhere in the package's text files. The only "password" hit is a governance policy line ("do not share passwords").

## Inconsistencies found in the received package (documented, NOT silently "fixed")

1. **Repository version naming.** The outer archive is named `…_v2.22_SITEMAP_INTEGRATED`, but the extracted root folder and its internal README still say **v2.21 FINAL LOCKED**. The v2.22 step appears to have been the sitemap integration only; no v2.22 release record was found inside.
2. **The "DIGITAL_INTEGRATED" manual is no longer a separate file.** Inside the asset repository, `VALIDA_Brand_Application_Manual_v2.0_FINAL_DIGITAL_INTEGRATED.pdf` is **byte-identical** to `…_LOCKED_WITH_SITEMAP.pdf` (SHA-256 `93410109…`, **145 pages**). The asset repository's internal README still describes the DIGITAL_INTEGRATED file as the current 144-page manual — that description is stale after the sitemap integration. **Canonical current manual = the 145-page WITH_SITEMAP file** (also the standalone file Saeed received), placed in `01-brand-manual/`.
3. **The handoff pack carries the 144-page manual.** `03-ai-website-handoff/…/LOCKED_BRAND_MANUAL_v2.0_FINAL.pdf` is 144 pages (SHA-256 `28b947f5…`) — the pre-sitemap lock. It is kept as received; use the 145-page manual in `01-brand-manual/` as canonical.
4. **Three governance files are byte-identical under three version names.** `07_GOVERNANCE/SOCIAL_MEDIA_AUDIT_v1.0.md`, `v1.1.md` and `v1.2.md` have the same SHA-256 (`616ae334…`). Either the audit never changed across versions or a copy was mislabelled — for the Brand Owner to confirm. Kept as received.
5. **Small internal duplicates inside the locked asset repository** (kept, because the tree carries its own integrity manifests — deleting inside it would break its verifiability): the v1.93 revision log appears in both `04_APPROVED/BRAND_MANUAL/` and `07_GOVERNANCE/`; `SpaceGrotesk-Variable.ttf` appears in both `Fonts/TTF/` and `Fonts/WEB/fonts/`.

## Duplicate policy applied at placement

Byte-identical duplicates **across** components (the manual ×3, logo masters ×2, several fonts, the wireframe PPTX — 13 duplicate groups, ~46 MB) were **kept**: each of the three components is a self-contained locked release, and the package's own handoff instructions say to keep the components together. Removing copies would break the components' internal manifests. The duplication is recorded here and in `MANIFEST.sha256` instead.

## Open items for the Brand Owner (Shervin)

- Confirm the v2.22 naming / issue a short v2.22 release note (finding 1).
- Confirm the SOCIAL_MEDIA_AUDIT version situation (finding 4).
- Decide whether the ten large manual PDFs should later be committed via Git LFS (see README size note).
