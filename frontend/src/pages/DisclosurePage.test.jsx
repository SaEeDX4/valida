import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AppRoutes } from '../routes/AppRouter.jsx';
import { findAccessibilityViolations } from '../test/axe.js';
import { CONTACT_GENERAL_ENQUIRIES_PATH, ROUTES, SECURITY_TXT_PATH } from '../routes/paths.js';
import { HWB_IDS } from './HowWeBuildPage.content.js';
import * as DISCLOSURE from './DisclosurePage.content.js';

/**
 * Disclosure — Proposal 6 (roadmap item C1). The page is one of the
 * three surfaces of the disclosure route; the others are the
 * security.txt the document server serves (pinned in seo.test.js and
 * documentServer.test.js, against the constants of this module) and
 * the How We Build reporting slot (pinned in HowWeBuildPage.test.jsx).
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

/** The claim-control patterns of Doc 02, as enforced on Products and How We Build. */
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

const ALL_DISCLOSURE_COPY = allStrings(DISCLOSURE).join('\n');

describe('Disclosure — content integrity', () => {
  it('registers the route, the address and the process link from the single sources', () => {
    expect(ROUTES.DISCLOSURE).toBe('/disclosure');
    expect(DISCLOSURE.DISCLOSURE_META.title).toBe('Report a Vulnerability | Valida');
    expect(DISCLOSURE.DISCLOSURE_EMAIL).toBe('security@cybervalida.com');
    expect(DISCLOSURE.SECURITY_TXT_HREF).toBe(SECURITY_TXT_PATH);
    // The back-link lands on clause 04's stable anchor (HWB-34b, HWB-35),
    // built from the anchor constant so it cannot drift from the section.
    expect(HWB_IDS.vulnerabilities).toBe('vulnerability-handling');
    expect(DISCLOSURE.HANDLING_PROCESS_PATH).toBe(`${ROUTES.HOW_WE_BUILD}#${HWB_IDS.vulnerabilities}`);
  });

  it('publishes exactly one email address — the disclosure address', () => {
    // (A trailing full stop is the sentence's, not the address's.)
    const emails = (ALL_DISCLOSURE_COPY.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []).map((email) =>
      email.replace(/[.,]+$/, ''),
    );
    expect([...new Set(emails)]).toEqual(['security@cybervalida.com']);
  });
});

describe('Disclosure — claim control (Doc 02)', () => {
  it('makes no customer, certification, metric, rating or price claim', () => {
    [...CLAIM_PATTERNS, ...PRODUCT_CLAIM_PATTERNS].forEach((pattern) =>
      expect(ALL_DISCLOSURE_COPY).not.toMatch(pattern),
    );
  });

  it('states no number at all — no counts, no dates, no figures to rot (the HWB-29 discipline)', () => {
    expect(ALL_DISCLOSURE_COPY).not.toMatch(/\d/);
  });

  it('promises no response time and no service level — acknowledgement is an aim, not a commitment', () => {
    expect(ALL_DISCLOSURE_COPY).not.toMatch(/within\s+\w+\s+(hour|day|week|month)/i);
    expect(ALL_DISCLOSURE_COPY).not.toMatch(/respond|reply|response time|acknowledge within/i);
    expect(DISCLOSURE.HANDLING.paragraphs.join(' ')).toMatch(/aim to acknowledge every report/i);
  });

  it('offers no bounty and no payment — and says so plainly, so no report is made expecting either', () => {
    const handling = DISCLOSURE.HANDLING.paragraphs.join(' ');
    expect(handling).toMatch(/does not operate a bug bounty programme/i);
    expect(handling).toMatch(/reports are not paid for/i);
    expect(ALL_DISCLOSURE_COPY).not.toMatch(/reward|compensation|we pay|payment of/i);
  });

  it('states the safe harbour the company adopted — scoped to this page, and nothing wider', () => {
    // Before the company's 2026-12-08 adoption this test pinned the
    // opposite (no legal undertaking anywhere in the copy). The page
    // now states the one adopted commitment, and the pin moves with it:
    // the commitment must be present, tied to the page's own requests,
    // and expressly bounded by them.
    const harbour = DISCLOSURE.SAFE_HARBOUR.paragraphs.join(' ');
    expect(harbour).toMatch(/will not pursue legal action/i);
    expect(harbour).toMatch(/their own accounts and their own data/i);
    expect(harbour).toMatch(/reasonable opportunity to address a report before publishing/i);
    expect(harbour).toMatch(/not covered by it/i);
    // Nothing wider is promised anywhere on the page: no immunity, no
    // waiver, no liability language in either direction.
    expect(ALL_DISCLOSURE_COPY).not.toMatch(/immunity|waiv|liable|liability/i);
  });

  it('keeps the scope exact: this website and badged products, nothing else invited', () => {
    expect(DISCLOSURE.SCOPE.items.join(' ')).toMatch(/this website/i);
    expect(DISCLOSURE.SCOPE.items.join(' ')).toMatch(/Built by Valida badge/);
    expect(DISCLOSURE.SCOPE.follow).toMatch(/outside what we can act on/i);
  });
});

describe('Disclosure — rendering', () => {
  it('renders the heading as its H1 and the address as a mailto link', async () => {
    const { container } = renderAt('/disclosure');
    expect(
      await screen.findByRole('heading', { level: 1, name: DISCLOSURE.HERO.heading }),
    ).toBeTruthy();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(document.title).toBe('Report a Vulnerability | Valida');
    const email = screen.getByRole('link', { name: DISCLOSURE.DISCLOSURE_EMAIL });
    expect(email.getAttribute('href')).toBe(`mailto:${DISCLOSURE.DISCLOSURE_EMAIL}`);
    const txt = screen.getByRole('link', { name: DISCLOSURE.ADDRESS.securityTxtLabel });
    expect(txt.getAttribute('href')).toBe(SECURITY_TXT_PATH);
  });

  it('states the scope, the report contents and the asks, each in full', async () => {
    renderAt('/disclosure');
    await screen.findByRole('heading', { level: 1 });
    [...DISCLOSURE.SCOPE.items, ...DISCLOSURE.INCLUDE.items, ...DISCLOSURE.ASK.items].forEach(
      (item) => expect(screen.getByText(item)).toBeTruthy(),
    );
    const products = screen.getByRole('link', { name: DISCLOSURE.SCOPE.productsLinkLabel });
    expect(products.getAttribute('href')).toBe(ROUTES.PRODUCTS);
  });

  it('links back to the published handling process at its stable anchor (HWB-34b)', async () => {
    renderAt('/disclosure');
    await screen.findByRole('heading', { level: 1 });
    DISCLOSURE.HANDLING.paragraphs.forEach((paragraph) =>
      expect(screen.getByText(paragraph)).toBeTruthy(),
    );
    const process = screen.getByRole('link', { name: DISCLOSURE.HANDLING.processLinkLabel });
    expect(process.getAttribute('href')).toBe(DISCLOSURE.HANDLING_PROCESS_PATH);
  });

  it('states the safe harbour in full, as its own section after the asks', async () => {
    renderAt('/disclosure');
    await screen.findByRole('heading', { level: 1 });
    expect(
      screen.getByRole('heading', { level: 2, name: DISCLOSURE.SAFE_HARBOUR.heading }),
    ).toBeTruthy();
    DISCLOSURE.SAFE_HARBOUR.paragraphs.forEach((paragraph) =>
      expect(screen.getByText(paragraph)).toBeTruthy(),
    );
  });

  it('routes everything that is not a security report to Contact', async () => {
    renderAt('/disclosure');
    await screen.findByRole('heading', { level: 1 });
    const contact = screen.getByRole('link', { name: DISCLOSURE.CLOSING.linkLabel });
    expect(contact.getAttribute('href')).toBe(CONTACT_GENERAL_ENQUIRIES_PATH);
  });

  it('keeps heading levels in order across the page', async () => {
    const { container } = renderAt('/disclosure');
    await screen.findByRole('heading', { level: 1 });
    const levels = [...container.querySelectorAll('main h1, main h2, main h3')].map((h) =>
      Number(h.tagName[1]),
    );
    levels.forEach((level, i) => {
      if (i > 0) expect(level - levels[i - 1]).toBeLessThanOrEqual(1);
    });
  });

  it('has no axe violations', async () => {
    const { container } = renderAt('/disclosure');
    await screen.findByRole('heading', { level: 1 });
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });
});
