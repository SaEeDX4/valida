/**
 * Disclosure — Proposal 6 of the website programme (roadmap item C1):
 * the responsible-disclosure route for this website and for the
 * products that carry the Built by Valida badge.
 *
 * The page states the route in prose; the same route is published in
 * machine-readable form as /.well-known/security.txt (RFC 9116, built
 * by src/seo/discovery.js from the constants in this module), and the
 * How We Build reporting slot carries it in short form (HWB-34). The
 * three surfaces are pinned to each other by their tests, so they
 * cannot drift apart silently.
 *
 * CLAIM CONTROL (02_BRAND_TRUTH_AND_CLAIMS.md) applies to this copy
 * exactly as it does to the canonical decks:
 *
 *   - Scope is stated exactly: this website, and the products that
 *     carry the badge. Nothing else is invited, because nothing else
 *     is ours to act on.
 *   - No response time is promised, in hours, days or any other unit.
 *     The only commitment about a reply is the stated aim to
 *     acknowledge every report — an intention, not a service level.
 *   - No bounty is offered or implied: no programme exists, and the
 *     page says so plainly, so a report is never made in expectation
 *     of payment.
 *   - Safe harbour is stated, in the single form the company adopted
 *     on 2026-12-08 (approved by Shervin Fallahdoust): a commitment not
 *     to pursue legal action against a researcher whose testing and
 *     reporting stay within this page's scope and its three requests.
 *     Nothing wider is promised — no immunity, no waiver, and no cover
 *     for activity outside the page. Before that adoption the page
 *     stated no legal undertaking at all; the commitment is recorded
 *     here so the copy and the decision cannot drift apart.
 *   - How reports are handled is not restated here: the published
 *     process is clause 04 of How We Build, and this page links back
 *     to it at its stable anchor (HWB-34b, HWB-35) — one canonical
 *     statement of the process, not two that can drift.
 */

import { CONTACT_GENERAL_ENQUIRIES_PATH, ROUTES, SECURITY_TXT_PATH } from '../routes/paths.js';
import { HWB_IDS } from './HowWeBuildPage.content.js';

export const DISCLOSURE_META = {
  title: 'Report a Vulnerability | Valida',
  description:
    'How to report a security vulnerability in the Valida website or in a product that carries the Built by Valida badge: the reporting address, what a report should include, and how reports are handled.',
};

/**
 * The disclosure address (roadmap item C1). Decided under the owner's
 * delegation; this constant is the single source the security.txt
 * builder and this page both read, and the How We Build slot's prose
 * is pinned to the same literal by its tests.
 */
export const DISCLOSURE_EMAIL = 'security@cybervalida.com';

/** The published handling process: clause 04 of the standard, at its stable anchor. */
export const HANDLING_PROCESS_PATH = `${ROUTES.HOW_WE_BUILD}#${HWB_IDS.vulnerabilities}`;

/** The machine-readable form of this route, served by the document server. */
export const SECURITY_TXT_HREF = SECURITY_TXT_PATH;

export const HERO = {
  eyebrow: 'RESPONSIBLE DISCLOSURE',
  heading: 'Reporting a vulnerability',
  intro:
    'If you have found a security vulnerability in this website, or in a product that carries the Built by Valida badge, report it to the address below. A report sent there enters the handling process published in How We Build; this page is that route, stated in full.',
};

export const ADDRESS = {
  heading: 'Where reports go',
  lead: 'Send reports to:',
  follow:
    'That address is the one destination for security reports about anything in the scope below. The same route is published in machine-readable form as this site’s security.txt.',
  securityTxtLabel: 'security.txt — the machine-readable form of this route',
};

export const SCOPE = {
  heading: 'What this covers',
  intro: 'This route is for security vulnerabilities in:',
  items: [
    'This website, cybervalida.com.',
    'A product that carries the Built by Valida badge. The products that carry it are listed on the Products page.',
  ],
  productsLinkLabel: 'The products that carry the badge',
  follow:
    'Anything else is outside what we can act on: a weakness in another company’s product or service belongs with that company.',
};

export const INCLUDE = {
  heading: 'What to include in a report',
  intro: 'A useful report contains:',
  items: [
    'The product, page or address affected.',
    'A description of the weakness, in your own words.',
    'The steps that reproduce it — or a proof of concept, if you have one.',
    'The impact as you see it: what someone could do with the weakness.',
    'An address we can reach you at, with questions about the report.',
  ],
  follow:
    'You do not need all of these to write. A partial report sent is worth more than a complete one withheld.',
};

export const HANDLING = {
  heading: 'How reports are handled',
  paragraphs: [
    'Every report sent to this address is recorded, prioritised by severity, and addressed under the vulnerability-handling process published in How We Build — the same process that governs the weaknesses we find ourselves. We aim to acknowledge every report.',
    'Valida does not operate a bug bounty programme, and reports are not paid for.',
  ],
  processLinkLabel: 'How vulnerabilities are handled — the published process',
};

export const ASK = {
  heading: 'What we ask of reporters',
  intro: 'Three things, asked of anyone who tests or reports:',
  items: [
    'Give us a reasonable opportunity to address a report before publishing its details.',
    'Test only against your own accounts and your own data. Do not access, copy or change anyone else’s.',
    'Keep testing from degrading the service for the people who use it.',
  ],
};

/**
 * The safe-harbour commitment, adopted by the company on 2026-12-08.
 * It answers the three requests above: a researcher who tests and
 * reports within them is not met with legal action for doing so. It
 * promises nothing wider — no immunity, no waiver — and covers no
 * activity outside this page's scope or requests.
 */
export const SAFE_HARBOUR = {
  heading: 'Safe harbour',
  paragraphs: [
    'Valida will not pursue legal action against a researcher who tests or reports in line with this page — testing only against their own accounts and their own data, keeping testing from degrading the service, and giving us a reasonable opportunity to address a report before publishing its details — for the activity that stays within those requests and the scope above.',
    'It covers good-faith testing and reporting carried out in line with this page. Activity outside the scope or the requests above is not covered by it.',
  ],
};

export const CLOSING = {
  heading: 'Not a security report?',
  body: 'Engagements, questions about the services, and everything else that is not a vulnerability report belong on the Contact page.',
  linkLabel: 'Contact — General Enquiries',
  href: CONTACT_GENERAL_ENQUIRIES_PATH,
};
