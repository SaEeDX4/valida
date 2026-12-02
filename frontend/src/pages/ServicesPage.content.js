import { CAPABILITIES } from './HomePage.content.js';

/**
 * Services copy — Proposal 1 of the UI/UX review (P-01), approved by the
 * owner 2026-12-02. This is the client path the Home capability list always
 * pointed at: /services and one page per canonical capability area.
 *
 * CLAIM CONTROL (02_BRAND_TRUTH_AND_CLAIMS.md) applies to this new copy
 * exactly as it does to the canonical decks:
 *
 *   - The seven areas, their titles and their lead descriptions are the
 *     canonical CAPABILITIES of HomePage.content.js (Doc 06 sections 24-30),
 *     imported — never retyped — so the two can never drift apart. Those
 *     entries describe technical direction, and the service pages keep that
 *     framing: they state what an area covers and what an engagement in it
 *     is structured to produce.
 *   - The scope, deliverables and engagement text below is written only
 *     from concepts the canonical decks already state (Home Doc 06
 *     sections 18-42; About sections 61-74): architecture, data flow, trust
 *     boundaries, least privilege, configuration, resilience, operational
 *     visibility, prioritisation by risk, evidence over assumption.
 *   - No client, customer, case study, metric, certification, award,
 *     testimonial, team size, timeline, price or outcome is stated or
 *     implied anywhere in this module. Nothing is phrased as delivered
 *     work or as a result anyone can expect.
 */

export const SERVICES_META = {
  title: 'Services | Valida',
  description:
    'Valida’s services across its seven focus areas: security engineering, secure software, application security, identity and access security, cloud and infrastructure security, vulnerability management, and security R&D.',
};

export const SERVICES_INDEX = {
  eyebrow: 'SERVICES',
  // The index states the same canonical heading and introduction as the
  // Home capability section (Doc 06 sections 22-23): one statement of the
  // offer, in one wording, wherever it appears.
  heading: CAPABILITIES.heading,
  intro: CAPABILITIES.intro,
  itemCta: 'View service',
};

export const SERVICES_CTA = {
  eyebrow: 'GENERAL ENQUIRIES',
  heading: 'Tell us about your system.',
  body: 'General enquiries are handled through the Contact page, which sets out what to write and where it goes.',
  cta: 'Talk to us',
};

/**
 * Per-area service content, keyed by the canonical capability title.
 *
 * `scope` — what the area covers. `deliverables` — the work products an
 * engagement in the area is structured to produce, introduced on the page
 * by DELIVERABLES_INTRO so the framing is explicit. `engagement` — the
 * shape of the work: how it is scoped and how it proceeds.
 */
const SERVICE_DETAILS = {
  'Security Engineering': {
    slug: 'security-engineering',
    scope: [
      'Security Engineering covers the architecture of a system and the technical controls within it: how its components trust one another, where its boundaries sit, and which engineering decisions determine the risk the system carries.',
      'The work considers architecture, data flow and controls together, because strong digital systems are not created by adding security at the end.',
    ],
    deliverables: [
      'A threat model of the system, its data flows and its trust boundaries',
      'Security architecture decisions, documented with the reasoning behind each one',
      'Technical control recommendations, prioritised by the risk they reduce',
      'Review findings stated against defined expectations, so each one can be checked',
    ],
    engagement:
      'An engagement begins with the architecture and data flow of the system in scope, not with a checklist applied at the end. It is scoped to a defined system or a defined question, and it adds the architecture a real requirement needs — not layers of complexity introduced only to look sophisticated.',
  },
  'Secure Software': {
    slug: 'secure-software',
    scope: [
      'Secure Software covers how software is designed and built: maintainable code, clear trust boundaries and defensive development practices, with security built into the development lifecycle rather than inspected in afterwards.',
      'The focus is the software itself — how it handles data, enforces rules in the right place and handles failure clearly — so that it remains understandable, testable and safe to change as it grows.',
    ],
    deliverables: [
      'Design and code review findings, each tied to the expectation it does not meet',
      'The software’s trust boundaries, documented for the data it handles',
      'Development practices documented so they can be repeated, not only applied once',
      'A decision record giving the reason for each meaningful security decision',
    ],
    engagement:
      'The work is scoped to a defined codebase or system and proceeds from its architecture and data flow. Findings are evidence-oriented: each one is shown against the code as it stands, rather than assumed.',
  },
  'Application Security': {
    slug: 'application-security',
    scope: [
      'Application Security covers the risks that emerge where applications, users, data, APIs and infrastructure meet — the points where a system’s assumptions about who is asking, and what they may do, are tested.',
      'It examines how an application authenticates and authorises requests, how it treats the data it is given, and how it behaves at its boundaries with other systems.',
    ],
    deliverables: [
      'An assessment of the application at its user, data and API boundaries',
      'Findings for each identified weakness, prioritised by risk',
      'Remediation guidance stated so that each fix can be verified once made',
      'A re-assessment of the corrected areas against the original findings',
    ],
    engagement:
      'An engagement is scoped to a defined application and its interfaces. The work follows the data: how requests arrive, how they are authorised, and where the answers go.',
  },
  'Identity & Access Security': {
    slug: 'identity-access-security',
    scope: [
      'Identity & Access Security covers authentication, authorization and access control: who or what is asking, how that is established, and what the answer allows.',
      'It treats identity as a core security boundary and least privilege as the default position: access that is not needed is access that should not exist.',
    ],
    deliverables: [
      'A review of authentication and authorization as implemented, not as intended',
      'An access model stating who can reach what, and why',
      'Findings where privilege exceeds need, prioritised by risk',
      'Access-control recommendations stated against the system’s actual use',
    ],
    engagement:
      'The work begins from the system’s real access paths — accounts, roles, services and the connections between them — and tests each one against the principle of least privilege.',
  },
  'Cloud & Infrastructure Security': {
    slug: 'cloud-infrastructure-security',
    scope: [
      'Cloud & Infrastructure Security covers the infrastructure a system runs on: configuration, access, resilience, operational visibility and system boundaries.',
      'It examines the decisions that determine whether the platform underneath an application narrows its risk or widens it — how it is configured, who can reach it, and what can be seen when something goes wrong.',
    ],
    deliverables: [
      'A configuration review made against the system’s own requirements',
      'An account of the infrastructure’s access paths and boundaries',
      'Resilience findings: where failure is anticipated, and where it is not',
      'Recommendations prioritised by risk, with the reasoning recorded',
    ],
    engagement:
      'An engagement is scoped to a defined environment or platform. It proceeds from how the infrastructure is actually configured and reached, and checks each finding against that evidence.',
  },
  'Vulnerability Management': {
    slug: 'vulnerability-management',
    scope: [
      'Vulnerability Management covers the disciplined identification, understanding, prioritisation and reduction of technical weaknesses across a system.',
      'It is a continuing discipline rather than a single pass: weaknesses are understood in the context of the system they sit in, so the order in which they are addressed follows risk rather than noise.',
    ],
    deliverables: [
      'A prioritised record of identified weaknesses, each with its context in the system',
      'The reasoning behind the order in which weaknesses should be addressed',
      'A remediation sequence ordered by risk',
      'A re-assessment of corrected weaknesses against the original findings',
    ],
    engagement:
      'The work starts from the systems in scope and the weaknesses that matter most within them. Prioritisation is evidence-oriented: a weakness is ranked by what it exposes in this system, not by its score in isolation.',
  },
  'Security R&D': {
    slug: 'security-rd',
    scope: [
      'Security R&D covers research and experimentation directed at better ways to build, evaluate and improve security-focused technology.',
      'As Valida’s technical platform develops, research, experimentation, security tooling and system improvement form part of its continuing engineering work.',
    ],
    deliverables: [
      'Research findings, documented with the evidence they rest on',
      'Prototype tooling that evaluates a security question in practice',
      'Evaluations of techniques and tools against defined expectations',
      'A recommendation on whether an approach should be adopted, and on what evidence',
    ],
    engagement:
      'Research work is framed as a defined question with defined expectations, so its outcome can be judged on evidence. Not every line of enquiry leads somewhere; the record of what was tested, and what it showed, is the product.',
  },
};

export const DELIVERABLES_HEADING = 'What an engagement produces';
export const DELIVERABLES_INTRO =
  'An engagement in this area is scoped before it begins, and is structured to produce:';
export const SCOPE_HEADING = 'What it covers';
export const ENGAGEMENT_HEADING = 'How an engagement is shaped';
export const MORE_SERVICES_HEADING = 'Other services';

/**
 * The seven services, in canonical order. Title and lead are the canonical
 * capability strings themselves; the detail fields are joined by title, so
 * a capability without service content — or service content without a
 * capability — fails loudly here rather than silently on the page.
 */
export const SERVICES = CAPABILITIES.items.map((item) => {
  const detail = SERVICE_DETAILS[item.title];
  if (!detail) throw new Error(`No service content for capability "${item.title}"`);
  return Object.freeze({ title: item.title, lead: item.body, ...detail });
});

export const SERVICE_BY_SLUG = Object.freeze(
  Object.fromEntries(SERVICES.map((service) => [service.slug, service])),
);

/** The service for a canonical capability title (the Home list's join key). */
export const SERVICE_BY_TITLE = Object.freeze(
  Object.fromEntries(SERVICES.map((service) => [service.title, service])),
);

/** Page title for a service detail page, in the site’s title pattern. */
export function serviceTitle(service) {
  return `${service.title} | Valida`;
}

/** Meta description for a service detail page: the canonical lead, attributed. */
export function serviceDescription(service) {
  return `${service.title} at Valida: ${service.lead}`;
}
