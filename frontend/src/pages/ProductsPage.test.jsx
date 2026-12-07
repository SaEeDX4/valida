import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { AppRoutes } from '../routes/AppRouter.jsx';
import { findAccessibilityViolations } from '../test/axe.js';
import { ICON_NAMES } from '../components/ui/Icon/Icon.jsx';
import { CONTACT_GENERAL_ENQUIRIES_PATH, ROUTES, productRoute } from '../routes/paths.js';
import {
  BADGE_EXPLAINER_PATH,
  BADGE_SECTION_ID,
  HOW_WE_BUILD,
  MORE_FROM_VALIDA,
  PRIVACY_SECTION_ID,
  PRODUCTS,
  PRODUCTS_INDEX,
  PRODUCT_BY_SLUG,
  PRODUCT_GROUPS,
  SECURITY_PRODUCTS_PANEL,
  productDescription,
  productTitle,
} from './ProductsPage.content.js';

/**
 * Products and Product Detail — Proposal 4 (roadmap item B1), owner
 * approval 2026-12-06. Direction A, "The Showcase".
 *
 * The routes are lazy-loaded (P-17), so assertions about page content
 * use findBy* queries: the Suspense fallback renders first and the page
 * settles once its chunk arrives.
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

/** The claim-control patterns of Doc 02, as enforced on Services. */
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

const ALL_PRODUCTS_COPY = [
  ...allStrings(PRODUCTS_INDEX),
  ...allStrings(MORE_FROM_VALIDA),
  ...allStrings(SECURITY_PRODUCTS_PANEL),
  ...allStrings(HOW_WE_BUILD),
  ...PRODUCTS.flatMap((product) => allStrings(product)),
].join('\n');

/** The fixed vocabulary of the Data & security summary (UX-10). */
const PRIVACY_LABELS = [
  'Collects',
  'Where it is processed',
  'How it is protected',
  'Payments',
  'Your control',
  'What we never do',
];

describe('Products — content integrity', () => {
  it('lists exactly the confirmed products, in index order', () => {
    expect(PRODUCTS.map((product) => product.slug)).toEqual(['eagergo']);
    const eagergo = PRODUCT_BY_SLUG.eagergo;
    expect(eagergo.group).toBe('more');
    expect(eagergo.status).toBe('live');
    expect(eagergo.badge).toBe(true);
  });

  it('uses unique, canonical-form slugs (Doc 04 sections 47-49)', () => {
    const slugs = PRODUCTS.map((product) => product.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    slugs.forEach((slug) => {
      expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(productRoute(slug)).toBe(`/products/${slug}`);
    });
  });

  it('gives every product the full template record (UX-08, UX-35)', () => {
    PRODUCTS.forEach((product) => {
      expect(product.name.length, product.slug).toBeGreaterThan(0);
      expect(product.description.length, product.slug).toBeGreaterThan(20);
      expect(PRODUCT_GROUPS[product.group], product.slug).toBeTruthy();
      expect(product.statusLabel.length, product.slug).toBeGreaterThan(0);
      expect(product.lead.length, product.slug).toBeGreaterThan(20);
      expect(product.heroLead.length, product.slug).toBeGreaterThan(20);
      // The category-honesty line (UX-09) is mandatory for a badged,
      // non-security product.
      if (product.group === 'more') {
        expect(product.categoryLine, product.slug).toMatch(/not a security product/i);
      }
      expect(product.story.length, product.slug).toBeGreaterThanOrEqual(2);
      expect(product.features.length, product.slug).toBeGreaterThanOrEqual(6);
      product.features.forEach((feature) => {
        expect(feature.name.length, product.slug).toBeGreaterThan(0);
        expect(feature.description.length, product.slug).toBeGreaterThan(20);
      });
      expect(product.built.length, product.slug).toBeGreaterThanOrEqual(2);
      expect(product.availability.length, product.slug).toBeGreaterThanOrEqual(2);
      product.availability.forEach((row) => {
        expect(row.label.length, product.slug).toBeGreaterThan(0);
        expect(row.statement.length, product.slug).toBeGreaterThan(20);
      });
      expect(product.getItExpectation.length, product.slug).toBeGreaterThan(20);
      expect(product.getItNotHappens.length, product.slug).toBeGreaterThan(20);
      expect(product.companyBody.length, product.slug).toBeGreaterThan(40);
      expect(product.moreBody.length, product.slug).toBeGreaterThan(20);
      expect(productTitle(product)).toBe(`${product.name} | Valida`);
      expect(productDescription(product)).toBe(product.description);
    });
  });

  it('carries the mandatory privacy & security summary, complete, in the fixed vocabulary (UX-10)', () => {
    PRODUCTS.forEach((product) => {
      expect(product.privacyFacts.map((fact) => fact.label), product.slug).toEqual(PRIVACY_LABELS);
      product.privacyFacts.forEach((fact) => {
        expect(fact.statement.length, `${product.slug} — ${fact.label}`).toBeGreaterThan(40);
      });
      expect(product.privacyNotice.href, product.slug).toMatch(/^https:\/\/eagergo\.com\//);
    });
  });

  it('points the get-it action only at the product’s canonical home (UX-21)', () => {
    PRODUCTS.forEach((product) => {
      expect(product.getIt.href).toBe('https://eagergo.com');
      expect(product.getIt.href).not.toMatch(/[?&]/);
    });
  });

  it('gives every product real media: its own mark, its module names, an honest caption', () => {
    PRODUCTS.forEach((product) => {
      expect(product.media.mark).toMatch(/^\/products\//);
      expect(product.media.markAlt.length, product.slug).toBeGreaterThan(0);
      expect(product.media.modules.length, product.slug).toBeGreaterThanOrEqual(2);
      expect(product.media.caption.length, product.slug).toBeGreaterThan(10);
      // A screenshot is either absent (null) or a complete, real asset
      // description — never a partial or invented one.
      if (product.media.screenshot !== null) {
        expect(product.media.screenshot.src).toMatch(/^\/products\//);
        expect(product.media.alt.length, product.slug).toBeGreaterThan(10);
      }
    });
  });

  it('states the badge standard with real iconography only', () => {
    expect(HOW_WE_BUILD.certifies).toHaveLength(3);
    HOW_WE_BUILD.principles.forEach((principle) => {
      expect(ICON_NAMES).toContain(principle.icon);
      expect(principle.heading.length).toBeGreaterThan(0);
      expect(principle.body.length).toBeGreaterThan(20);
    });
    expect(HOW_WE_BUILD.signoff).toMatch(/security function/i);
    expect(HOW_WE_BUILD.notMeans).toMatch(/not a third-party certification/i);
    // Proposal 5 (C2): every badge now points at the full standard on its
    // own page; the section here remains as its summary (HWB-06, HWB-07).
    expect(BADGE_EXPLAINER_PATH).toBe(ROUTES.HOW_WE_BUILD);
    expect(BADGE_SECTION_ID).toBe('how-we-build');
  });
});

describe('Products — claim control (Doc 02)', () => {
  it('the products copy makes no customer, certification, metric, rating or price claim', () => {
    [...CLAIM_PATTERNS, ...PRODUCT_CLAIM_PATTERNS].forEach((pattern) =>
      expect(ALL_PRODUCTS_COPY).not.toMatch(pattern),
    );
  });

  it('publishes no email address in the products copy — enquiries route through Contact', () => {
    expect(ALL_PRODUCTS_COPY).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });

  it('names no future security product, feature or date (roadmap B3 honesty)', () => {
    expect(SECURITY_PRODUCTS_PANEL.body).toMatch(/No names or dates are announced/);
    expect(PRODUCTS.filter((product) => product.group === 'security')).toEqual([]);
  });
});

describe('Products index — rendering', () => {
  it('renders the statement hero as its H1, with the two-group intro', async () => {
    renderAt('/products');
    expect(
      await screen.findByRole('heading', { level: 1, name: PRODUCTS_INDEX.heading }),
    ).toBeTruthy();
    expect(screen.getByText(PRODUCTS_INDEX.intro)).toBeTruthy();
  });

  it('renders exactly one H1 and a linear heading outline', async () => {
    const { container } = renderAt('/products');
    await screen.findByRole('heading', { level: 1 });
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    const levels = [...container.querySelectorAll('main h1, main h2')].map((h) =>
      Number(h.tagName[1]),
    );
    levels.forEach((level, i) => {
      if (i > 0) expect(level - levels[i - 1]).toBeLessThanOrEqual(1);
    });
  });

  it('features the live product: name, lead, lifecycle chip, badge and the internal action', async () => {
    renderAt('/products');
    await screen.findByRole('heading', { level: 1 });
    const product = PRODUCT_BY_SLUG.eagergo;
    expect(screen.getByRole('heading', { level: 2, name: product.name })).toBeTruthy();
    expect(screen.getByText(product.lead)).toBeTruthy();
    expect(screen.getByText(product.statusLabel)).toBeTruthy();
    expect(screen.getByText(product.trustLine)).toBeTruthy();
    const badge = screen.getByRole('link', { name: /Built by Valida/ });
    expect(badge.getAttribute('href')).toBe(BADGE_EXPLAINER_PATH);
    const cta = screen.getByRole('link', { name: PRODUCTS_INDEX.featureCta });
    expect(cta.getAttribute('href')).toBe(productRoute(product.slug));
  });

  it('carries no outbound link anywhere on the index (UX-15)', async () => {
    const { container } = renderAt('/products');
    await screen.findByRole('heading', { level: 1 });
    const main = container.querySelector('main');
    const external = [...main.querySelectorAll('a[href^="http"]')];
    expect(external).toEqual([]);
    expect(main.textContent).not.toContain('eagergo.com/privacy');
  });

  it('renders the security panel honestly: in development, bridged to Services, badgeless (UX-19, UX-23)', async () => {
    const { container } = renderAt('/products');
    await screen.findByRole('heading', { level: 1 });
    const section = container.querySelector('section[aria-label="Security products"]');
    expect(section).toBeTruthy();
    expect(
      within(section).getByRole('heading', { level: 2, name: SECURITY_PRODUCTS_PANEL.heading }),
    ).toBeTruthy();
    expect(within(section).getByText(SECURITY_PRODUCTS_PANEL.body)).toBeTruthy();
    expect(
      within(section).getByRole('link', { name: SECURITY_PRODUCTS_PANEL.linkLabel }).getAttribute('href'),
    ).toBe('/services');
    expect(within(section).queryByRole('link', { name: /Built by Valida/ })).toBeNull();
  });

  it('summarises the badge at the retained anchor and defers to the full standard (UX-18, HWB-07)', async () => {
    const { container } = renderAt('/products');
    await screen.findByRole('heading', { level: 1 });
    const section = container.querySelector(`#${BADGE_SECTION_ID}`);
    expect(section).toBeTruthy();
    // The summary keeps the principles and the certifies list in brief.
    HOW_WE_BUILD.principles.forEach((principle) =>
      expect(within(section).getByText(principle.heading)).toBeTruthy(),
    );
    HOW_WE_BUILD.certifies.forEach((item) => expect(within(section).getByText(item)).toBeTruthy());
    // The full criteria — sign-off and does-not-mean — now live on the
    // standard page; their pins moved to HowWeBuildPage.test.jsx with the
    // text. This section must not restate them (one canonical statement).
    expect(within(section).queryByText(HOW_WE_BUILD.signoff)).toBeNull();
    expect(within(section).queryByText(HOW_WE_BUILD.notMeans)).toBeNull();
    const onward = within(section).getByRole('link', {
      name: 'How we build — the standard behind the badge',
    });
    expect(onward.getAttribute('href')).toBe(BADGE_EXPLAINER_PATH);
  });

  it('points its enquiry CTA at the Contact page’s General Enquiries section', async () => {
    renderAt('/products');
    await screen.findByRole('heading', { level: 1 });
    const ctas = screen.getAllByRole('link', { name: 'Talk to us' });
    expect(ctas).toHaveLength(2);
    ctas.forEach((cta) => expect(cta.getAttribute('href')).toBe(CONTACT_GENERAL_ENQUIRIES_PATH));
  });

  it('sets the Products title and description', async () => {
    renderAt('/products');
    await screen.findByRole('heading', { level: 1 });
    expect(document.title).toBe('Products | Valida');
  });

  it('makes no unapproved claim anywhere in main', async () => {
    const { container } = renderAt('/products');
    await screen.findByRole('heading', { level: 1 });
    const text = container.querySelector('main').textContent;
    [...CLAIM_PATTERNS, ...PRODUCT_CLAIM_PATTERNS].forEach((pattern) =>
      expect(text).not.toMatch(pattern),
    );
  });

  it('navigates from the feature action to the product page', async () => {
    renderAt('/products');
    const link = await screen.findByRole('link', { name: PRODUCTS_INDEX.featureCta });
    await userEvent.click(link);
    expect(await screen.findByRole('heading', { level: 1, name: 'Eagergo' })).toBeTruthy();
  });

  it('has no axe violations', async () => {
    const { container } = renderAt('/products');
    await screen.findByRole('heading', { level: 1 });
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });
});

describe('Product Detail — rendering', () => {
  const product = PRODUCT_BY_SLUG.eagergo;

  it('renders the identity header: name, category honesty, lifecycle chip and badge', async () => {
    renderAt(productRoute(product.slug));
    expect(await screen.findByRole('heading', { level: 1, name: product.name })).toBeTruthy();
    expect(screen.getByText(product.categoryLine)).toBeTruthy();
    expect(screen.getByText(product.heroLead)).toBeTruthy();
    expect(screen.getByText(product.statusLabel)).toBeTruthy();
    const badges = screen.getAllByRole('link', { name: /Built by Valida/ });
    badges.forEach((badge) => expect(badge.getAttribute('href')).toBe(BADGE_EXPLAINER_PATH));
    expect(document.title).toBe('Eagergo | Valida');
  });

  it('renders exactly one H1 and a linear heading outline', async () => {
    const { container } = renderAt(productRoute(product.slug));
    await screen.findByRole('heading', { level: 1 });
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    const levels = [...container.querySelectorAll('main h1, main h2, main h3')].map((h) =>
      Number(h.tagName[1]),
    );
    levels.forEach((level, i) => {
      if (i > 0) expect(level - levels[i - 1]).toBeLessThanOrEqual(1);
    });
  });

  it('renders the story, every feature and the build statements from the record', async () => {
    renderAt(productRoute(product.slug));
    await screen.findByRole('heading', { level: 1 });
    product.story.forEach((paragraph) => expect(screen.getByText(paragraph)).toBeTruthy());
    product.features.forEach((feature) => {
      expect(screen.getByRole('heading', { level: 3, name: new RegExp(feature.name) })).toBeTruthy();
      expect(screen.getByText(feature.description)).toBeTruthy();
    });
    product.built.forEach((paragraph) => expect(screen.getByText(paragraph)).toBeTruthy());
    expect(screen.getByText(new RegExp(product.slogan.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))).toBeTruthy();
  });

  it('renders the privacy & security summary complete, anchored, before the handoff (UX-10, UX-11)', async () => {
    const { container } = renderAt(productRoute(product.slug));
    await screen.findByRole('heading', { level: 1 });
    const section = container.querySelector(`#${PRIVACY_SECTION_ID}`);
    expect(section).toBeTruthy();
    product.privacyFacts.forEach((fact) => {
      expect(within(section).getByText(fact.label)).toBeTruthy();
      expect(within(section).getByText(fact.statement)).toBeTruthy();
    });
    const notice = within(section).getByRole('link', { name: new RegExp(product.privacyNotice.label) });
    expect(notice.getAttribute('href')).toBe(product.privacyNotice.href);
    expect(notice.getAttribute('target')).toBe('_blank');
    expect(notice.getAttribute('rel')).toBe('noopener noreferrer');
    // The hero's anchor link names this section and lands on it.
    const anchor = screen.getByRole('link', { name: product.privacyHeading });
    expect(anchor.getAttribute('href')).toBe(`#${PRIVACY_SECTION_ID}`);
  });

  it('confines every outbound link on the site to this page, named before the click (UX-15, UX-20)', async () => {
    const { container } = renderAt(productRoute(product.slug));
    await screen.findByRole('heading', { level: 1 });
    const main = container.querySelector('main');
    const external = [...main.querySelectorAll('a[href^="http"]')];
    // Two get-it buttons (hero and Get Eagergo) plus the privacy-notice link.
    expect(external).toHaveLength(3);
    external.forEach((link) => {
      expect([product.getIt.href, product.privacyNotice.href]).toContain(link.getAttribute('href'));
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    });
    const getItButtons = external.filter((link) => link.getAttribute('href') === product.getIt.href);
    expect(getItButtons).toHaveLength(2);
    getItButtons.forEach((button) =>
      expect(button.textContent).toContain(product.getIt.label),
    );
    expect(screen.getByText(product.getItExpectation)).toBeTruthy();
    expect(screen.getByText(product.getItNotHappens)).toBeTruthy();
    product.availability.forEach((row) => {
      expect(screen.getByText(row.statement)).toBeTruthy();
    });
  });

  it('links back to the index and across to Services and About, never to itself', async () => {
    renderAt(productRoute(product.slug));
    await screen.findByRole('heading', { level: 1 });
    const main = screen.getByRole('main');
    const allProducts = within(main)
      .getAllByRole('link', { name: PRODUCTS_INDEX.backToIndex })
      .map((link) => link.getAttribute('href'));
    expect(allProducts.length).toBeGreaterThanOrEqual(2);
    allProducts.forEach((href) => expect(href).toBe('/products'));
    expect(within(main).getByRole('link', { name: 'Valida’s services' }).getAttribute('href')).toBe(
      '/services',
    );
    expect(within(main).getByRole('link', { name: 'About Valida' }).getAttribute('href')).toBe(
      '/about',
    );
    expect(
      within(main).getByRole('link', { name: 'What the badge means' }).getAttribute('href'),
    ).toBe(BADGE_EXPLAINER_PATH);
  });

  it('makes no unapproved claim anywhere in main', async () => {
    const { container } = renderAt(productRoute(product.slug));
    await screen.findByRole('heading', { level: 1 });
    const text = container.querySelector('main').textContent;
    [...CLAIM_PATTERNS, ...PRODUCT_CLAIM_PATTERNS].forEach((pattern) =>
      expect(text).not.toMatch(pattern),
    );
  });

  it('has no axe violations', async () => {
    const { container } = renderAt(productRoute(product.slug));
    await screen.findByRole('heading', { level: 1 });
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });

  it('renders the application 404 for an unknown product slug', async () => {
    renderAt('/products/not-a-product');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'This page doesn’t exist.' }),
    ).toBeTruthy();
    expect(document.title).toBe('Page Not Found | Valida');
  });
});

describe('the outbound confinement holds on the older pages too (UX-15)', () => {
  it.each([
    ['/', 'Home'],
    ['/services', 'Services'],
  ])('%s carries no link to eagergo.com', async (path) => {
    const { container } = renderAt(path);
    await screen.findByRole('heading', { level: 1 });
    const eagergoLinks = [...container.querySelectorAll('a[href*="eagergo.com"]')];
    expect(eagergoLinks).toEqual([]);
  });
});
