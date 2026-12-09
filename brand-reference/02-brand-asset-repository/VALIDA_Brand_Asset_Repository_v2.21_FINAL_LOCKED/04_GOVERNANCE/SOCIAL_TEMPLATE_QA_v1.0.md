# VALIDA Social Template QA — v1.0

Status: technical layout QA pass after corrective edits; not a public-release certification.

## Scope
Six editable PowerPoint channel templates: LinkedIn, Instagram Feed/Grid, Instagram Story/Reel, Facebook, TikTok and YouTube.

## Findings and corrections
- Instagram Story/Reel and TikTok: several shapes extended beyond the 9:16 slide canvas because their horizontal geometry was authored wider than the page. Horizontal positions and widths were proportionally corrected to the actual 4.5 × 8 inch canvas; text sizes were proportionally reduced to preserve hierarchy and prevent clipping.
- LinkedIn carousel: off-canvas objects were found beyond the 8 × 10 inch slide boundary and removed.
- All six templates were re-opened and converted through LibreOffice after correction.
- Programmatic bounds check: zero shapes outside slide boundaries in all six channel templates.
- ZIP integrity test: PASS.

## Remaining release gates
- Insert and verify the official approved logo variant in each intended publication layout; editable wordmark text is not a substitute for the master logo.
- Verify exact platform upload dimensions, safe areas and crops in the live platform interfaces.
- Check font substitution on the actual production workstation, contrast, captions/subtitles, accessibility, permissions and factual claims.
- Obtain owner review of completed, real campaign examples before public use.

These files remain editable working templates. This QA pass does not make them approved campaign content or certify platform-specific upload compliance.
