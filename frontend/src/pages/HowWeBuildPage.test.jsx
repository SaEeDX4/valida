import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AppRoutes } from '../routes/AppRouter.jsx';
import { findAccessibilityViolations } from '../test/axe.js';
import { CONTACT_GENERAL_ENQUIRIES_PATH, ROUTES, SECURITY_TXT_PATH, productRoute } from '../routes/paths.js';
import { BADGE_EXPLAINER_PATH, HOW_WE_BUILD, PRIVACY_SECTION_ID } from './ProductsPage.content.js';
import * as HWB from './HowWeBuildPage.content.js';

/**
 * "How we build" — Proposal 5 (roadmap item C2), Direction 1, "The
 * Standard". Requirements HWB-01…HWB-47 (PRODUCTS-UX-JOURNEYS'
 * successor document, HOWWEBUILD-JOURNEYS.md) are the acceptance
 * criteria; the ones a unit test can pin are pinned here.
 *
 * The route is lazy-loaded (P-17), so assertions about page content
 * use findBy* queries: the Suspense fallback renders first and the
 * page settles once its chunk arrives.
 */
function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.scrollTo = vi.fn();
});

/** The claim-control patterns of Doc 02, as enforced on Products. */
const CLAIM_PATTERNS = [
  /\bour clients?\b/i, /\bour customers?\b/i, /\bwe deliver\b/i,
  /\bwe protect customers\b/i, /\bwe have secured\b/i, /\bproven solutions?\b/i,
  /ISO\s?27/i, /SOC\s?2/i, /\bcertified\b/i, /\baward\b/i, /\btestimonial\b/i,
  /\b24\/7\b/i, /\bguarantee\b/i, /\btrusted by\b/i, /\byears of experience\b/i,
  /lorem ipsum/i, /coming soon/i, /\bTBD\b/, /placeholder/i, /sample client/i,
];

/** Product-specific additions: ratings, counts and pressure claims. */
const PRODUCT_CLAIM_PATTERNS = [
  /\bratings?\b/i, /\bstars?\b/i, /\bdownloads?\b/i, /money-back/i,
  /\brisk-free\b/i, /\bbest-in-class\b/i, /world-class/i, /\$\s?\d/, /€\s?\d/,
];

/** Every string in a value, recursively — the whole copy deck, swept at once. */
function allStrings(value) {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(allStrings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(allStrings);
  return [];
}

const ALL_HWB_COPY = allStrings(HWB).join('\n');

describe('How We Build — content integrity', () => {
  it('registers the route and the badge target together (HWB-01, HWB-06)', () => {
    expect(ROUTES.HOW_WE_BUILD).toBe('/how-we-build');
    expect(BADGE_EXPLAINER_PATH).toBe(ROUTES.HOW_WE_BUILD);
    expect(HWB.HOW_WE_BUILD_META.title).toBe('How We Build | Valida');
  });

  it('pins the vulnerability-handling anchor C1 will link into (HWB-35)', () => {
    expect(HWB.HWB_IDS.vulnerabilities).toBe('vulnerability-handling');
  });

  it('keeps the contents list equal to the sections, in the fixed order (HWB-17, HWB-22)', () => {
    expect(HWB.CONTENTS.entries.map((entry) => entry.id)).toEqual([
      HWB.HWB_IDS.atAGlance,
      HWB.HWB_IDS.signOff,
      HWB.HWB_IDS.built,
      HWB.HWB_IDS.vulnerabilities,
      HWB.HWB_IDS.privacy,
      HWB.HWB_IDS.limits,
      HWB.HWB_IDS.onward,
    ]);
    expect(HWB.CONTENTS.entries.map((entry) => entry.label)).toEqual([
      HWB.AT_A_GLANCE.heading,
      HWB.SIGN_OFF.heading,
      HWB.BUILT.heading,
      HWB.VULNERABILITIES.heading,
      HWB.PRIVACY.heading,
      HWB.LIMITS.heading,
      HWB.ONWARD.heading,
    ]);
  });

  it('numbers the clauses in reading order, limits included (Direction 1)', () => {
    expect([
      HWB.AT_A_GLANCE.clause,
      HWB.SIGN_OFF.clause,
      HWB.BUILT.clause,
      HWB.VULNERABILITIES.clause,
      HWB.PRIVACY.clause,
      HWB.LIMITS.clause,
    ]).toEqual(['01', '02', '03', '04', '05', '06']);
  });

  it('opens every body section with a single-sentence summary (HWB-24)', () => {
    const summaries = [
      HWB.AT_A_GLANCE.summary,
      HWB.SIGN_OFF.summary,
      HWB.BUILT.summary,
      HWB.VULNERABILITIES.summary,
      HWB.PRIVACY.summary,
      HWB.LIMITS.summary,
      ...HWB.BUILT.stages.map((stage) => stage.summary),
    ];
    summaries.forEach((summary) => {
      expect(summary.endsWith('.'), summary).toBe(true);
      expect(summary.slice(0, -1), summary).not.toContain('. ');
    });
  });

  it('states the badge criteria from the single source, unaltered (HWB-23)', () => {
    // The page renders HOW_WE_BUILD itself; its governed shape is pinned
    // here as it was when the pins lived with the /products section.
    expect(HOW_WE_BUILD.certifies).toHaveLength(3);
    expect(HOW_WE_BUILD.signoff).toMatch(/security function/i);
    expect(HOW_WE_BUILD.notMeans).toMatch(/not a third-party certification/i);
  });

  it('carries the dated gates panel and the dated worked example (research sections 4-5)', () => {
    const gates = Object.fromEntries(HWB.BUILT.gates.rows.map((row) => [row.label, row.statement]));
    expect(gates['Checks on every pull request']).toContain('9');
    expect(gates['Dependency audit gate']).toMatch(/High severity/);
    expect(gates['Audit-gate exceptions']).toMatch(/30 days/);
    expect(gates['Counts as of']).toBe('December 2026');
    expect(HWB.VULNERABILITIES.example.join(' ')).toContain('GHSA-xfcm-rmv3-crmq');
    expect(HWB.VULNERABILITIES.example.join(' ')).toContain('CVSS 7.5');
    // The review is first-party, and the copy says so (claim 14, CAREFUL).
    expect(HWB.VULNERABILITIES.review).toMatch(/our own review of our own systems/i);
    expect(HWB.VULNERABILITIES.review).not.toMatch(/independent|external audit/i);
  });

  it('keeps the honest limits in the open (research L1-L4)', () => {
    const items = HWB.LIMITS.items.join('\n');
    expect(items).toMatch(/no third-party security certification/i);
    expect(items).toMatch(/error monitoring covers the two server services/i);
    expect(items).toMatch(/no request data and no personal information/i);
    expect(items).not.toMatch(/error monitoring is not enabled/i);
    expect(items).toMatch(/Deployment is automatic, and only behind the gate/i);
    expect(items).not.toMatch(/Deployment is not automatic/i);
    expect(items).toMatch(/DMARC on cybervalida\.online is in monitoring mode/i);
  });

  it('states HSTS exactly as configured — no subdomains or preload claim (claim 8, CAREFUL)', () => {
    const operate = HWB.BUILT.stages.find((stage) => stage.name === 'Operate');
    const text = operate.paragraphs.join(' ');
    expect(text).toMatch(/HSTS with a one-year max-age/);
    expect(text).not.toMatch(/includeSubDomains|preload/i);
  });
});

describe('How We Build — claim control (Doc 02, HWB-26, HWB-29, HWB-33)', () => {
  it('makes no customer, certification, metric, rating or price claim', () => {
    [...CLAIM_PATTERNS, ...PRODUCT_CLAIM_PATTERNS].forEach((pattern) =>
      expect(ALL_HWB_COPY).not.toMatch(pattern),
    );
  });

  it('publishes exactly one email address — the disclosure address C1 published', () => {
    // Before C1 this deck published no address at all; the one address
    // now published is the disclosure route's, and no other may appear.
    // (A trailing full stop is the sentence's, not the address's.)
    const emails = (ALL_HWB_COPY.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []).map((email) =>
      email.replace(/[.,]+$/, ''),
    );
    expect([...new Set(emails)]).toEqual(['security@cybervalida.com']);
  });

  it('carries the disclosure route now that C1 has shipped (HWB-33, inverted by C1 as HWB-33 itself prescribed)', () => {
    expect(ALL_HWB_COPY).toMatch(/security\.txt/i);
    expect(ALL_HWB_COPY).toMatch(/well-known/i);
    expect(ALL_HWB_COPY).toMatch(/\/disclosure/);
    expect(HWB.VULNERABILITIES.reportSlot.links.map((link) => link.href)).toEqual([
      'mailto:security@cybervalida.com',
      ROUTES.DISCLOSURE,
      SECURITY_TXT_PATH,
    ]);
  });

  it('states no number beyond the approved, dated figures (HWB-29)', () => {
    // The approved figures: the standard's version, the December 2026
    // dates, the gates panel (9 checks, 30-day exceptions, the dated
    // test counts), the stated rate limits, and the worked example's
    // CVSS score. The GHSA identifier is an artefact name, not a
    // figure, and is removed before counting.
    const digits = new Set(
      [...ALL_HWB_COPY.replace(/GHSA-[a-z0-9-]+/gi, '').matchAll(/\d[\d,.]*/g)].map((m) =>
        m[0].replace(/[.,]+$/, ''),
      ),
    );
    expect([...digits].sort()).toEqual(
      [
        '01', '02', '03', '04', '05', '06',
        '1,001', '1,465', '1.0', '10', '120', '15', '2026', '3,107', '30', '4', '6', '7.5', '9',
      ].sort(),
    );
  });

  it('names no product as used in recruitment (HWB-15)', () => {
    expect(ALL_HWB_COPY).not.toMatch(/used in .*recruitment|recruitment.*uses/i);
  });
});

describe('How We Build — rendering', () => {
  it('renders the statement hero as its H1, with the document record', async () => {
    const { container } = renderAt('/how-we-build');
    expect(
      await screen.findByRole('heading', { level: 1, name: HOW_WE_BUILD.heading }),
    ).toBeTruthy();
    expect(screen.getByText(HOW_WE_BUILD.intro)).toBeTruthy();
    expect(screen.getByText(HWB.HERO.follow)).toBeTruthy();
    const hero = container.querySelector('section[aria-labelledby="how-we-build-heading"]');
    HWB.STANDARD_DOCUMENT.rows.forEach((row) => {
      expect(within(hero).getByText(row.statement)).toBeTruthy();
    });
    const products = screen.getByRole('link', { name: HWB.HERO.productsLinkLabel });
    expect(products.getAttribute('href')).toBe(ROUTES.PRODUCTS);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(document.title).toBe('How We Build | Valida');
  });

  it('renders the sections in the fixed order, contents first-class (HWB-16, HWB-17, HWB-22)', async () => {
    const { container } = renderAt('/how-we-build');
    await screen.findByRole('heading', { level: 1 });
    const main = container.querySelector('main');
    const h2s = [...main.querySelectorAll('h2')].map((h) => h.textContent);
    expect(h2s).toEqual(HWB.CONTENTS.entries.map((entry) => entry.label));
    // Heading levels never skip.
    const levels = [...main.querySelectorAll('h1, h2, h3, h4')].map((h) => Number(h.tagName[1]));
    levels.forEach((level, i) => {
      if (i > 0) expect(level - levels[i - 1]).toBeLessThanOrEqual(1);
    });
    // The contents list is a labelled nav of plain fragment links, in order.
    const nav = screen.getByRole('navigation', { name: HWB.CONTENTS.label });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      HWB.CONTENTS.entries.map((entry) => `#${entry.id}`),
    );
    expect(links.map((link) => link.textContent)).toEqual(
      HWB.CONTENTS.entries.map((entry) => entry.label),
    );
    // Every contents target exists as a section anchor.
    HWB.CONTENTS.entries.forEach((entry) => {
      expect(main.querySelector(`#${entry.id}`)).toBeTruthy();
    });
  });

  it('makes the glance complete for a skim reader: criteria, sign-off owner, limits (HWB-20)', async () => {
    const { container } = renderAt('/how-we-build');
    await screen.findByRole('heading', { level: 1 });
    const section = container.querySelector(`#${HWB.HWB_IDS.atAGlance}`);
    expect(section).toBeTruthy();
    HOW_WE_BUILD.certifies.forEach((item) =>
      expect(within(section).getByText(item)).toBeTruthy(),
    );
    expect(within(section).getByText(HOW_WE_BUILD.signoff)).toBeTruthy();
    expect(HOW_WE_BUILD.signoff).toMatch(/security function/i);
    HWB.AT_A_GLANCE.limitsShort.forEach((item) =>
      expect(within(section).getByText(item)).toBeTruthy(),
    );
  });

  it('states the full criteria where the badge points: sign-off and does-not-mean (UX-18, migrated pins)', async () => {
    const { container } = renderAt('/how-we-build');
    await screen.findByRole('heading', { level: 1 });
    const signOff = container.querySelector(`#${HWB.HWB_IDS.signOff}`);
    // The sign-off record names the accountable function exactly.
    expect(within(signOff).getByText('Valida’s security function')).toBeTruthy();
    expect(within(signOff).getByText(/a product in development never carries it/i)).toBeTruthy();
    const limits = container.querySelector(`#${HWB.HWB_IDS.limits}`);
    expect(within(limits).getByText(HOW_WE_BUILD.notMeans)).toBeTruthy();
    HWB.LIMITS.items.forEach((item) => expect(within(limits).getByText(item)).toBeTruthy());
  });

  it('renders the lifecycle stages, the gates panel and the three principles in their sections', async () => {
    const { container } = renderAt('/how-we-build');
    await screen.findByRole('heading', { level: 1 });
    const built = container.querySelector(`#${HWB.HWB_IDS.built}`);
    HWB.BUILT.stages.forEach((stage) => {
      expect(within(built).getByRole('heading', { level: 3, name: stage.name })).toBeTruthy();
      expect(within(built).getByText(stage.summary)).toBeTruthy();
    });
    HWB.BUILT.gates.rows.forEach((row) =>
      expect(within(built).getByText(row.statement)).toBeTruthy(),
    );
    const vuln = container.querySelector(`#${HWB.HWB_IDS.vulnerabilities}`);
    expect(within(vuln).getByText(HOW_WE_BUILD.principles[1].heading)).toBeTruthy();
    const privacy = container.querySelector(`#${HWB.HWB_IDS.privacy}`);
    expect(within(privacy).getByText(HOW_WE_BUILD.principles[2].heading)).toBeTruthy();
    expect(within(built).getByText(HOW_WE_BUILD.principles[0].heading)).toBeTruthy();
  });

  it('carries the reporting slot in its final shape: the disclosure route, in the same block (HWB-31, HWB-34a)', async () => {
    const { container } = renderAt('/how-we-build');
    await screen.findByRole('heading', { level: 1 });
    const section = container.querySelector(`#${HWB.HWB_IDS.vulnerabilities}`);
    expect(within(section).getByText(HWB.VULNERABILITIES.reportSlot.body)).toBeTruthy();
    // The interim wording is gone: the slot no longer routes reports
    // through Contact, and does not describe the route as interim.
    expect(HWB.VULNERABILITIES.reportSlot.body).not.toMatch(/current route for security reports/i);
    expect(HWB.VULNERABILITIES.reportSlot.body).toMatch(/security@cybervalida\.com/);
    const links = HWB.VULNERABILITIES.reportSlot.links.map((link) => {
      const rendered = within(section).getByRole('link', { name: link.label });
      return [link.label, rendered.getAttribute('href')];
    });
    expect(links).toEqual([
      ['security@cybervalida.com', 'mailto:security@cybervalida.com'],
      ['The disclosure page — what to include, and what is in scope', ROUTES.DISCLOSURE],
      ['security.txt — the machine-readable form of this route', SECURITY_TXT_PATH],
    ]);
    // The worked example and the first-party review sit in the same section.
    expect(within(section).getByText(/GHSA-xfcm-rmv3-crmq/)).toBeTruthy();
    expect(within(section).getByText(HWB.VULNERABILITIES.review)).toBeTruthy();
  });

  it('shows the privacy instance: the six fixed labels, from the product record (HWB-27)', async () => {
    const { container } = renderAt('/how-we-build');
    await screen.findByRole('heading', { level: 1 });
    const section = container.querySelector(`#${HWB.HWB_IDS.privacy}`);
    const labels = ['Collects', 'Where it is processed', 'How it is protected', 'Payments', 'Your control', 'What we never do'];
    labels.forEach((label) => expect(within(section).getByText(label)).toBeTruthy());
    const link = within(section).getByRole('link', { name: HWB.PRIVACY.exampleLinkLabel });
    expect(link.getAttribute('href')).toBe(`${productRoute('eagergo')}#${PRIVACY_SECTION_ID}`);
  });

  it('closes with the onward routes in audience order and no outbound link (HWB-25)', async () => {
    const { container } = renderAt('/how-we-build');
    await screen.findByRole('heading', { level: 1 });
    const section = container.querySelector(`#${HWB.HWB_IDS.onward}`);
    const links = within(section)
      .getAllByRole('link')
      .map((link) => [link.textContent, link.getAttribute('href')]);
    expect(links).toEqual([
      ['Contact — General Enquiries', CONTACT_GENERAL_ENQUIRIES_PATH],
      ['Report a vulnerability', ROUTES.DISCLOSURE],
      ['Careers', ROUTES.CAREERS],
    ]);
    const main = container.querySelector('main');
    expect([...main.querySelectorAll('a[href^="http"]')]).toEqual([]);
    expect(main.textContent).not.toContain('eagergo.com');
  });

  it('prints the colophon: version, the change-log entries, the maintenance rule', async () => {
    const { container } = renderAt('/how-we-build');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText(HWB.COLOPHON.versionLine)).toBeTruthy();
    expect(screen.getByText(HWB.COLOPHON.changes[0].note)).toBeTruthy();
    // The C1 flip is recorded in the log, as the maintenance rule on
    // this same page requires of every change.
    expect(screen.getByText(HWB.COLOPHON.changes[1].note)).toBeTruthy();
    expect(HWB.COLOPHON.changes[1].note).toMatch(/security@cybervalida\.com/);
    expect(screen.getByText(HWB.COLOPHON.maintenance)).toBeTruthy();
    expect(container.querySelector('main').textContent).toContain('1.0');
  });

  it('makes no unapproved claim anywhere in main', async () => {
    const { container } = renderAt('/how-we-build');
    await screen.findByRole('heading', { level: 1 });
    const text = container.querySelector('main').textContent;
    [...CLAIM_PATTERNS, ...PRODUCT_CLAIM_PATTERNS].forEach((pattern) =>
      expect(text).not.toMatch(pattern),
    );
    // Since C1 shipped, the rendered page carries the disclosure route
    // openly — the address and the security.txt reference are present,
    // where the pre-C1 version of this test required their absence.
    expect(text).toMatch(/security@cybervalida\.com/);
    expect(text).toMatch(/security\.txt/);
  });

  it('has no axe violations', async () => {
    const { container } = renderAt('/how-we-build');
    await screen.findByRole('heading', { level: 1 });
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });
});
