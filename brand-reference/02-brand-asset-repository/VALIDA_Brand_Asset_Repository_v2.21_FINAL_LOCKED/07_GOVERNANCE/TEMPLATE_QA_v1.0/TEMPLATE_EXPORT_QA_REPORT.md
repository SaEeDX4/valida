# VALIDA Template QA — Technical Export Check
Date: 2026-11-30
Baseline: locked Brand Application Manual v1.92
Repository baseline: v1.4 locked

## Test performed
Each editable template was opened and converted to PDF using LibreOffice headless mode. Page counts and text extraction were checked using PyMuPDF.

| Editable source | Result | Output pages |
|---|---:|---:|
| LinkedIn carousel PPTX | PASS | 6 |
| Sales deck PPTX | PASS | 8 |
| Website landing-page wireframe PPTX | PASS | 1 |
| Report DOCX | PASS | 2 |

## What this proves
All four editable source files can be opened by the conversion engine and exported to PDF with the expected page/slide count and extractable text.

## What this does not prove
- Pixel-perfect rendering in Microsoft Office or on all devices.
- Correct rendering on machines where Space Grotesk and IBM Plex Sans are installed.
- LinkedIn mobile crop/readability, browser responsiveness or accessibility conformance.
- Approval of final copy, claims, images or legal wording.
- Brand Owner sign-off for publication.

## Next action
Run visual review in the target Office environment with the supplied fonts installed; then record Brand Owner approval per template. For the website wireframe, implementation and responsive testing must occur in the actual website stack.
