# Original archives — as received

The complete package, exactly as received from the Brand Owner's handoff (2026-12-03, via Saeed 2026-12-08), is preserved in this repository:

| Original file | Size (bytes) | SHA-256 | Stored as |
|---|---|---|---|
| `VALIDA_AI_Website_Handoff_Pack_v1.1.zip` | 19,374,006 | `7afefe59840d62a6b79f041567d85e6e7fa2211548aa0611d434950a66ff6733` | whole file, this folder |
| `VALIDA_Brand_Asset_Repository_v2.22_SITEMAP_INTEGRATED.zip` | 154,917,007 | `ab8515db8e9926c314abe77aea4e6c37eb945d34a8ccc79d63c6acde4810112d` | two parts (see below) |
| `VALIDA_Brand_Application_Manual_v2.0_FINAL_LOCKED_WITH_SITEMAP.pdf` (standalone) | 22,593,063 | `93410109e600ce9c27a170d3ff7ed48f7faf2111fd489f8708608de9f68fc5f6` | committed under `01-brand-manual/` |

## Why the Asset Repository ZIP is in two parts
GitHub rejects any single file over 100 MB. The original ZIP (154,917,007 bytes) is therefore stored byte-exactly as two sequential parts in this folder:

- `VALIDA_Brand_Asset_Repository_v2.22_SITEMAP_INTEGRATED.zip.part-00` — 94,371,840 bytes — SHA-256 `ec3282192b26288c2b6e885ff0b86f3596a576d9fe171ae72880c88cb978341a`
- `VALIDA_Brand_Asset_Repository_v2.22_SITEMAP_INTEGRATED.zip.part-01` — 60,545,167 bytes — SHA-256 `5821fa30752a898a7277c065b1f14303e72ec9ce4b6e0cd77eacbabd81a54624`

Reassemble and verify (Linux/macOS):
```bash
cat VALIDA_Brand_Asset_Repository_v2.22_SITEMAP_INTEGRATED.zip.part-* > VALIDA_Brand_Asset_Repository_v2.22_SITEMAP_INTEGRATED.zip
sha256sum VALIDA_Brand_Asset_Repository_v2.22_SITEMAP_INTEGRATED.zip
# must print: ab8515db8e9926c314abe77aea4e6c37eb945d34a8ccc79d63c6acde4810112d
```
The extracted contents of both archives are also committed in full under `02-brand-asset-repository/` and `03-ai-website-handoff/`, so the parts are a preservation copy, not the only copy. Both archives passed full CRC integrity testing on 2026-12-08 before extraction.
