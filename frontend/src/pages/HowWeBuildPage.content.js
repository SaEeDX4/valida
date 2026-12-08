/**
 * "How we build" — Proposal 5 of the website programme (roadmap item
 * C2), Direction 1, "The Standard": the page is the standard behind the
 * Built by Valida badge, published as a versioned, clause-numbered
 * document. It is the full statement the badge explainer on /products
 * summarises; the badge wording itself (what the badge certifies, who
 * signs off, what it does not mean) is NOT restated here — it is imported
 * from ProductsPage.content.js, where HOW_WE_BUILD is the single source,
 * so the summary and the standard can never drift apart (HWB-23).
 *
 * CLAIM CONTROL (02_BRAND_TRUTH_AND_CLAIMS.md) applies to this copy
 * exactly as it does to the canonical decks, extended by the C2 research
 * claim list: every practice stated here is a mechanism Valida performs,
 * traced to a verified source, and the numbers are dated. In particular:
 *
 *   - No client, customer, case study, metric, certification, award,
 *     testimonial, rating, user count, price or outcome is stated or
 *     implied. The review this page describes is Valida's own, and is
 *     never called independent or external.
 *   - The HSTS sentence is stated exactly as configured: a one-year
 *     max-age, with no subdomains or preload claim — neither is set.
 *   - The dependency currently carried under an audit-gate exception is
 *     not named; the exception mechanism is described, the package is a
 *     disclosure decision for the security function, not a copy decision.
 *   - The limits section keeps the honest items in the open: no
 *     third-party certification, production error monitoring enabled
 *     on the two server services only (the browser bundle is not
 *     monitored), deployment automatic behind the full CI gate with
 *     the manual checklist retained as the fallback, email
 *     authentication still being tightened in stages.
 *   - One email address is published: the disclosure address, in the
 *     reporting slot only. The slot originally carried an interim
 *     route (Contact, General Enquiries) under HWB-32, with HWB-33
 *     barring any disclosure link or security.txt mention until the
 *     route existed. Roadmap item C1 (Proposal 6) published the route
 *     — security@cybervalida.com, the Disclosure page and
 *     /.well-known/security.txt — and flipped the slot to it in this
 *     module only, exactly as HWB-34 specified: same section, same
 *     block, same anchor, no layout change.
 */

import { CONTACT_GENERAL_ENQUIRIES_PATH, ROUTES, SECURITY_TXT_PATH, productRoute } from '../routes/paths.js';
import { PRIVACY_SECTION_ID } from './ProductsPage.content.js';

export const HOW_WE_BUILD_META = {
  title: 'How We Build | Valida',
  description:
    'The standard behind the Built by Valida badge: what it certifies, who signs products off against it, how Valida builds, verifies and operates its products, and what the badge does not mean.',
};

/**
 * The onward link label used wherever another page points at this one
 * (the /products summary, About's Engineering section): the link names
 * the destination and its content before the click (HWB-05).
 */
export const STANDARD_LINK_LABEL = 'How we build — the standard behind the badge';

/**
 * The page's section anchors. `vulnerabilities` is the stable fragment
 * the disclosure hand-off (C1) will link into permanently; renaming it
 * after this page ships is a breaking change (HWB-35).
 */
export const HWB_IDS = Object.freeze({
  atAGlance: 'at-a-glance',
  signOff: 'sign-off',
  built: 'how-products-are-built',
  vulnerabilities: 'vulnerability-handling',
  privacy: 'privacy-and-honesty',
  limits: 'what-the-badge-does-not-mean',
  onward: 'onward-routes',
});

/** The hero's follow-on copy; the intro itself is HOW_WE_BUILD.intro. */
export const HERO = {
  follow:
    'This page is that standard, published in full: the clauses a product is signed off against, the process its weaknesses enter, the way its privacy statements are produced — and the limits of all three. It is kept as a maintained document: versioned, dated, and changed only through the change log at the foot of this page.',
  productsLinkLabel: 'See the products that carry the badge',
};

/**
 * The standard's identity card: a maintained document has an owner, a
 * version and a history. Rendered as label rows, the PrivacyFacts
 * pattern, in the page head.
 */
export const STANDARD_DOCUMENT = {
  label: 'DOCUMENT RECORD',
  rows: [
    { label: 'Standard', statement: 'How we build — the standard behind the Built by Valida badge' },
    { label: 'Version', statement: '1.0' },
    { label: 'Published', statement: 'December 2026' },
    { label: 'Owner', statement: 'Valida’s security function' },
    { label: 'Applies to', statement: 'Every product that carries the Built by Valida badge' },
  ],
};

/** The contents list (HWB-22): every section, in the page's fixed order. */
export const CONTENTS = {
  label: 'On this page',
  entries: [
    { id: HWB_IDS.atAGlance, label: 'The standard at a glance' },
    { id: HWB_IDS.signOff, label: 'Sign-off: how the badge is earned' },
    { id: HWB_IDS.built, label: 'How products are built' },
    { id: HWB_IDS.vulnerabilities, label: 'How vulnerabilities are handled' },
    { id: HWB_IDS.privacy, label: 'Privacy copy is a build output' },
    { id: HWB_IDS.limits, label: 'What the badge does not mean' },
    { id: HWB_IDS.onward, label: 'Onward routes' },
  ],
};

/**
 * Clause 01 — the standard at a glance (HWB-19, HWB-20). The criteria
 * themselves render from HOW_WE_BUILD (certifies, sign-off); this block
 * holds the summary sentence and the limits in short form, so a reader
 * who reads only the head and this section has an accurate picture.
 */
export const AT_A_GLANCE = {
  clause: '01',
  eyebrow: 'THE STANDARD',
  heading: 'The standard at a glance',
  summary:
    'The badge certifies three things, names the function that signs a product off against them, and states plainly what it does not mean.',
  limitsShort: [
    'Not a third-party certification.',
    'Not a promise that a product has no vulnerabilities.',
    'Never a claim that a product is a security product.',
  ],
};

/**
 * Clause 02 — sign-off (HWB-21). What earning the badge requires, what
 * is recorded, and the withdrawal condition; then one real sign-off,
 * rendered in the record's own format as the worked example.
 */
export const SIGN_OFF = {
  clause: '02',
  eyebrow: 'SIGN-OFF',
  heading: 'Sign-off: how the badge is earned',
  summary:
    'A product carries the badge only when Valida’s security function has signed it off against this standard, and it keeps the badge only while it continues to meet it.',
  paragraphs: [
    'What is recorded at sign-off is the product, the version of this standard it was signed against, the function that signed, and the date. A sign-off that is not recorded has not happened.',
    'The badge is earned at sign-off, not assigned in advance: a product in development never carries it, and a product is listed on this site only when it can be described truthfully, with its data practices stated on its own page.',
    'The badge is also withdrawn. A product that stops meeting the standard loses the mark, and its listing changes to say so — a standard with no withdrawal condition would be a slogan, not a standard.',
  ],
  recordLabel: 'A SIGN-OFF, IN THE RECORD’S OWN FORMAT',
  record: [
    { label: 'Product', statement: 'Eagergo' },
    { label: 'Group', statement: 'More from Valida — an interview-preparation platform, not a security product' },
    { label: 'Standard', statement: 'How we build, version 1.0' },
    { label: 'Signed off by', statement: 'Valida’s security function' },
    { label: 'Date', statement: 'December 2026' },
  ],
  recordFollow:
    'The badge in force can be checked where it is carried: on Eagergo’s page, including the privacy & security summary this standard requires for it.',
  recordLinks: [
    { label: 'Eagergo’s page', href: productRoute('eagergo') },
    { label: 'Its privacy & security summary', href: `${productRoute('eagergo')}#${PRIVACY_SECTION_ID}` },
  ],
};

/**
 * Clause 03 — how products are built (HWB-17 step 4). Five stages in a
 * fixed order; the section opens with the first badge principle
 * (HOW_WE_BUILD.principles[0], rendered by the page), and the gates
 * panel carries the quantified enforcement layer, dated (research
 * section 4). Every practice below is stated at the specificity of the
 * C2 research claim list.
 */
export const BUILT = {
  clause: '03',
  eyebrow: 'THE LIFECYCLE',
  heading: 'How products are built',
  summary:
    'Every badged product is designed, built, verified, released and operated under the same five-stage lifecycle, with a gate at each point where a weakness would otherwise pass silently.',
  stages: [
    {
      name: 'Design',
      summary: 'What a system may touch is decided before it is built, in stated trust boundaries and least-privilege access.',
      paragraphs: [
        'Access is designed, not accumulated. Database access is split into least-privilege roles defined in the repository, each granted per collection and per action. When a new collection is created, the grant is exact: the API’s role received four actions on the rate-limit counters collection — find, insert, update and remove — and nothing more.',
      ],
    },
    {
      name: 'Build',
      summary: 'Code is written to fail closed, to keep secrets out of the repository, and to treat every uploaded file as hostile.',
      paragraphs: [
        'Configuration fails closed. A service refuses to start on malformed production configuration, and the admin surface does not exist unless every one of its secrets validates — a misconfigured deployment stops at the door rather than running weakened.',
        'Secrets are never written into the repository. The deployment configuration declares the names of the environment variables each service needs, and nothing else; the values exist only in the deployment itself.',
        'Uploaded files are treated as hostile. A candidate résumé is structurally inspected, scanned by a real antivirus engine, and released from quarantine only after its checksum is re-verified and the release is written to the audit record.',
      ],
    },
    {
      name: 'Verify',
      summary: 'Every change runs the full automated suite, and the security properties the standard depends on are encoded as tests, not left as conventions.',
      paragraphs: [
        'Nine checks run on every pull request — unit, database, end-to-end and audit suites among them — and a change merges only when all nine are green. A red gate stops the merge until the change is put right.',
        'The invariants are tests: log-redaction suites that fail if a secret reaches a log line, injection-negative suites, and static bans on unsafe patterns in the frontend.',
      ],
    },
    {
      name: 'Release',
      summary: 'A change counts as shipped when it is verified live in production — not when it merges.',
      paragraphs: [
        'Production configuration is code. One file in the repository describes all three production services exactly as they run, reconciled against the live services, and every release follows a written deploy-and-verify checklist: deploy, then verify the live routes one by one.',
        'That checklist exists because of a finding. In December 2026 we found security work that had been merged and green in CI for weeks but had never reached production, because automatic deployment was off. The correction was deployed and verified route by route, and the checklist is the control that keeps a merged fix from being mistaken for a shipped one.',
      ],
    },
    {
      name: 'Operate',
      summary: 'In operation the same discipline keeps running: shared limits, checked backups, and one canonical site to secure.',
      paragraphs: [
        'Rate limiting is shared through the database rather than held in one process’s memory, so the limits hold across restarts and would hold across instances: 120 requests per minute per address generally, 10 per 15 minutes for applications, and 30 per 15 minutes for admin login. If the store is unreachable, limiting degrades to per-process memory — never to off.',
        'Backups are checked every day by an automated job that verifies the newest database snapshot is recent. The account that job uses can list snapshots and change nothing.',
        'This site is served under the discipline it describes: HSTS with a one-year max-age, a strict content security policy — the document server allows scripts from itself only, with no inline scripts — and referrer and frame protections on every response.',
        'There is one canonical domain: cybervalida.online redirects permanently to cybervalida.com, path and query preserved, so there is one site to secure and monitor.',
      ],
    },
  ],
  gates: {
    heading: 'The gates, in numbers',
    rows: [
      { label: 'Checks on every pull request', statement: '9 — and a change merges only when all nine are green' },
      { label: 'Dependency audit gate', statement: 'Fails the build at High severity or above' },
      { label: 'Audit-gate exceptions', statement: 'Owner-approved, exactly scoped, and expire within 30 days' },
      { label: 'Frontend tests', statement: '1,465 passing' },
      { label: 'Backend unit tests', statement: '3,107 passing' },
      { label: 'Backend database tests', statement: '1,001 passing in CI' },
      { label: 'Counts as of', statement: 'December 2026' },
    ],
  },
};

/**
 * Clause 04 — vulnerability handling (HWB-17 step 5). The section opens
 * with the second badge principle (HOW_WE_BUILD.principles[1]). The
 * worked example is the December advisory, told as a dated record; the
 * review paragraph is first-party and says so. The reporting slot is
 * the C1 hand-off point (HWB-31…HWB-35): it carried the interim route
 * until C1 shipped, and now carries the disclosure route — the address,
 * the Disclosure page and the security.txt reference — in this module
 * only, in the same position it always occupied.
 */
export const VULNERABILITIES = {
  clause: '04',
  eyebrow: 'VULNERABILITY HANDLING',
  heading: 'How vulnerabilities are handled',
  summary:
    'A weakness found in a badged product is recorded, prioritised and addressed under Valida’s own process, and a fix counts only when it is deployed and verified.',
  steps: [
    {
      name: 'Recorded',
      body: 'Every finding is recorded, with its severity and the code it affects. Nothing is handled from memory.',
    },
    {
      name: 'Prioritised',
      body: 'Severity sets the order of work, and a high-severity finding blocks the release it arrives in until it is dealt with.',
    },
    {
      name: 'Fixed first',
      body: 'Where an official fix exists, the fix is applied. An exception is never a substitute for an available patch.',
    },
    {
      name: 'Excepted only under governance',
      body: 'An exception is available only where no fix exists. It must be owner-approved and exactly scoped, and it expires within 30 days; carrying it further takes a fresh, recorded decision.',
    },
    {
      name: 'Deployed and verified',
      body: 'A fix is finished when it is deployed to production and verified there. A merged fix that has not shipped closes nothing.',
    },
  ],
  exampleHeading: 'A worked example: the December advisory',
  example: [
    'On 4 December 2026, a high-severity advisory — GHSA-xfcm-rmv3-crmq, CVSS 7.5 — was published against Mongoose, a library this site’s backend pins: crafted query projections could expose fields the schema marks as hidden, such as password hashes and reset tokens.',
    'The audit gate blocked the release the advisory arrived in. We assessed the exposure against the actual code — the vulnerable feature is not used by this backend — and because an official patch existed, the library was upgraded rather than excepted. The fix was then deployed to production and verified there, not merely merged.',
  ],
  review:
    'This process has been run on ourselves. In November and December 2026, Valida’s security function put this website and its API through a full security review — our own review of our own systems, not an external one. It raised no critical or high findings, and every code-level finding it did raise has since been closed under the process above.',
  reportSlot: {
    heading: 'Report a vulnerability',
    body: 'If you have found a vulnerability in this site or in a product that carries the badge, report it to security@cybervalida.com. A report sent there enters the process described on this page: it is recorded, prioritised by severity, and addressed under the steps above. The disclosure page sets out what to include in a report and the scope of what we can act on, and the same route is published in machine-readable form as this site’s security.txt.',
    links: [
      { label: 'security@cybervalida.com', href: 'mailto:security@cybervalida.com', kind: 'email' },
      { label: 'The disclosure page — what to include, and what is in scope', href: ROUTES.DISCLOSURE, kind: 'route' },
      { label: 'security.txt — the machine-readable form of this route', href: SECURITY_TXT_PATH, kind: 'document' },
    ],
  },
};

/**
 * Clause 05 — privacy & honesty (HWB-17 step 6). The section opens with
 * the third badge principle (HOW_WE_BUILD.principles[2]); the worked
 * instance is Eagergo's summary, whose six fixed labels render from the
 * product record itself, so the vocabulary cannot drift.
 */
export const PRIVACY = {
  clause: '05',
  eyebrow: 'PRIVACY & HONESTY',
  heading: 'Privacy copy is a build output',
  summary:
    'What a badged product says about your data is written from the product’s own published privacy notice and checked against what the product actually does.',
  paragraphs: [
    'A product’s privacy summary on this site follows a fixed format — the same six facts, in the same order, on every product page — so a reader who learns the format on one product can check the next one quickly.',
    'Each summary is written from the product’s own published privacy notice, including its silences: where the notice makes no claim, the summary makes none. The summary simplifies the notice; it never contradicts it, and the full notice always governs.',
  ],
  exampleLead:
    'The instance in force today is Eagergo’s. Its summary was written from Eagergo’s published privacy notice and checked against it on 6 December 2026. The six facts it states are:',
  exampleLinkLabel: 'Read Eagergo’s privacy & security summary',
  exampleHref: `${productRoute('eagergo')}#${PRIVACY_SECTION_ID}`,
};

/**
 * Clause 06 — the limits, in full (HWB-17 step 7). The badge's
 * does-not-mean statement renders from HOW_WE_BUILD; below it, the
 * dated list of what Valida does not claim yet. Items leave this list
 * only when they stop being true.
 */
export const LIMITS = {
  clause: '06',
  eyebrow: 'LIMITS',
  heading: 'What the badge does not mean',
  summary:
    'The badge has edges, and they are stated here in full: what it does not certify, and what Valida does not yet claim.',
  yetHeading: 'What we do not claim — yet',
  yetIntro: 'A standard that hides its gaps is marketing. These are ours, as of December 2026:',
  items: [
    'We hold no third-party security certification, and no external firm has audited these products. The review described on this page was Valida’s own.',
    'Production error monitoring covers the two server services — the API and this site’s document server — and no more: every event is rebuilt from a strict allowlist, carrying no request data and no personal information, and the code that runs in a visitor’s browser is deliberately not monitored.',
    'Deployment is automatic, and only behind the gate: a merge deploys itself once the full CI suite is green, and nothing deploys any other way. The written deploy-and-verify checklist described on this page — the control added after the December 2026 finding — remains the fallback if the automatic path is unavailable.',
    'Email authentication is still being tightened, in stages. DMARC on cybervalida.online is in monitoring mode, and the hardening of cybervalida.com is a staged proposal, not a completed state.',
  ],
};

/**
 * The closing block (HWB-25): the onward routes in audience order —
 * the client route first, then the reporting route (the HWB-31 slot's
 * target, in its current state: the disclosure route since C1
 * shipped), then the candidate route. No outbound link to any product
 * site appears anywhere on this page.
 */
export const ONWARD = {
  eyebrow: 'ONWARD',
  heading: 'Onward routes',
  routes: [
    {
      heading: 'Clients and enquiries',
      body: 'For engagements, and for questions about the services this standard supports.',
      linkLabel: 'Contact — General Enquiries',
      href: CONTACT_GENERAL_ENQUIRIES_PATH,
    },
    {
      heading: 'Security reports',
      body: 'The current route for reporting a vulnerability in this site or in a badged product.',
      linkLabel: 'Report a vulnerability',
      href: ROUTES.DISCLOSURE,
    },
    {
      heading: 'Candidates',
      body: 'Work under this standard: the open roles, and the team that practises it.',
      linkLabel: 'Careers',
      href: ROUTES.CAREERS,
    },
  ],
};

/**
 * The colophon: the version line, the change log and the maintenance
 * rule, printed at the foot of the page. At publication the log has
 * exactly one honest entry; its presence, not its length, is the
 * signal — any future weakening of this standard has to happen here,
 * in public.
 */
export const COLOPHON = {
  versionLine: 'How we build — version 1.0, December 2026.',
  changes: [
    { version: '1.0', date: 'December 2026', note: 'First publication of the standard.' },
    {
      version: '1.0',
      date: 'December 2026',
      note: 'Clause 04’s reporting route went live: reports now go to security@cybervalida.com, and the disclosure page and security.txt are published.',
    },
    {
      version: '1.0',
      date: 'December 2026',
      note: 'Clause 06 brought up to date under two company decisions: production error monitoring is enabled on the two server services, and deployment is automatic behind the full CI gate.',
    },
  ],
  maintenance:
    'The claims on this page are re-verified whenever it is updated. Anything that stops being true comes off the page, and every change is recorded here.',
};
