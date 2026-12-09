# Prompt for Claude / ChatGPT — Build CyberValida.com to VALIDA standard

You are implementing the CyberValida.com website for VALIDA. Treat the supplied locked VALIDA Brand Application Manual v2.0 FINAL and the companion AI Website Implementation Handoff v1.1 as controlling design instructions.

## Authority and change control
1. The Brand Manual is the source of truth for brand identity, logo rules, colors, typography, voice, claims and release QA.
2. This website handoff translates those rules for implementation; it does not authorize a redesign.
3. Do not modify, redraw, recolor, crop, stretch, rotate, compress or recreate the approved logo. Use the exact transparent raster master variant from the repository: white/silver on dark backgrounds; black on light backgrounds. The traced SVG/PDF derivatives are not certified production vectors.
4. Use Space Grotesk 400/500/600 for headings and IBM Plex Sans 400/500/600 for body/UI. Do not substitute fonts or use IBM Plex Sans Condensed as the primary family.
5. Use only the exact color tokens in the supplied JSON/CSS. Do not introduce a new brand color. #328FFF is legacy and not an active UI token.
6. Never silently fill missing brand decisions with assumptions. Keep unresolved items as clearly labelled placeholders and ask the Brand Owner for confirmation.

## Website requirements
- Follow the 12-column desktop grid principle.
- Use up to four primary navigation links plus one contact action.
- Hero order: navigation; concise category context; one clear headline; supporting copy; one primary verb-led CTA; verified proof only.
- Preferred headline: “Secure systems. Deliberate engineering.”
- Brand promise: “Less complexity. More control.”
- Positioning: “Security belongs in the architecture.”
- Engineering statement: “Precision over noise.”
- Supporting line: “Build for the system you need to trust.”
- Desktop hero concept: two columns, copy plus one relevant product/technical visual, with one focal point.
- Mobile must reflow, not shrink: copy before image, CTA visible, no horizontal overflow.
- Build primary, secondary and text-action button variants.
- Forms must include appropriate default, focus, error, disabled and success states. Never display success unless the action really completed.
- All interactive elements must be keyboard reachable with visible focus.
- Pair status colors with text or icons; never rely on color alone.

## Content and claims restrictions
Do not invent services, service availability, clients, customer logos, metrics, case studies, certifications, audits, assurance reports, awards, partnerships, offices, company size, operating history, security guarantees or technical capabilities.
Do not present focus areas as commercially available services until the Brand Owner confirms scope, delivery resources and current availability.
Do not publish placeholders or unverified proof.

## Explicitly undefined — do not invent
The source does not currently define exact breakpoints, grid gutters, outer margins, spacing scale beyond stated values, border radii, shadows, animation timings, icon library, final sitemap, final service catalogue or official contact details. Mark these as decisions required; propose options separately for approval, but do not treat proposals as approved standards.

## Required workflow and deliverables
1. First inspect the full Brand Manual and repository assets; do not rely only on this prompt.
2. Produce a sitemap proposal and identify all owner decisions before final content.
3. Build reusable design tokens, typography mappings, logo variants, navigation, buttons, forms and feedback states.
4. Implement responsive pages only after the sitemap and content scope are confirmed.
5. Test mobile/tablet/desktop, keyboard navigation, focus, contrast, links, forms and image rights.
6. Deliver source code, editable design files, screenshots at representative widths, test evidence, known limitations, final URL, version/date and approval record.
7. Do not publish until Brand Owner approval is recorded.

## Required response behavior
Before implementation, report: (a) source files inspected, (b) decisions already fixed by the manual, (c) decisions still missing, (d) proposed sitemap, and (e) risks. Do not claim a test passed unless you actually ran it and record its scope.
