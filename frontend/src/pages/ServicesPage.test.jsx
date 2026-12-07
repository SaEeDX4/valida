import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { AppRoutes } from '../routes/AppRouter.jsx';
import { findAccessibilityViolations } from '../test/axe.js';
import { CAPABILITIES } from './HomePage.content.js';
import {
  SERVICES,
  SERVICES_CTA,
  SERVICES_INDEX,
  SERVICES_META,
  serviceDescription,
  serviceTitle,
} from './ServicesPage.content.js';
import { GENERAL_ENQUIRIES_ID } from './ContactPage.content.js';
import { CONTACT_GENERAL_ENQUIRIES_PATH, serviceRoute } from '../routes/paths.js';

/**
 * Services and Service Detail — Proposal 1 (P-01), owner approval
 * 2026-12-02.
 *
 * The routes are lazy-loaded (P-17), so assertions about page content use
 * findBy* queries: the Suspense fallback renders first and the page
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

/** The claim-control patterns of Doc 02, as enforced on Home (HomePage.test). */
const CLAIM_PATTERNS = [
  /\bour clients?\b/i, /\bour customers?\b/i, /\bwe deliver\b/i,
  /\bwe protect customers\b/i, /\bwe have secured\b/i, /\bproven solutions?\b/i,
  /ISO\s?27/i, /SOC\s?2/i, /\bcertified\b/i, /\baward\b/i, /\btestimonial\b/i,
  /\b24\/7\b/i, /\bguarantee\b/i, /\btrusted by\b/i, /\byears of experience\b/i,
  /lorem ipsum/i, /coming soon/i, /\bTBD\b/, /placeholder/i, /sample client/i,
];

const ALL_SERVICES_COPY = SERVICES.flatMap((service) => [
  service.title,
  service.lead,
  ...service.scope,
  ...service.deliverables,
  service.engagement,
  serviceDescription(service),
]).join('\n');

describe('Services — content integrity', () => {
  it('covers exactly the seven canonical capabilities, in canonical order', () => {
    expect(SERVICES).toHaveLength(7);
    expect(SERVICES.map((service) => service.title)).toEqual(
      CAPABILITIES.items.map((item) => item.title),
    );
  });

  it('reuses the canonical lead for every area, never a paraphrase', () => {
    SERVICES.forEach((service, index) => {
      expect(service.lead).toBe(CAPABILITIES.items[index].body);
    });
  });

  it('gives every area a scope, deliverables and an engagement shape', () => {
    SERVICES.forEach((service) => {
      expect(service.scope.length, service.title).toBeGreaterThanOrEqual(2);
      expect(service.deliverables.length, service.title).toBeGreaterThanOrEqual(3);
      expect(service.engagement.length, service.title).toBeGreaterThan(40);
    });
  });

  it('uses unique, canonical-form slugs (Doc 04 sections 47-49)', () => {
    const slugs = SERVICES.map((service) => service.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    slugs.forEach((slug) => {
      expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(serviceRoute(slug)).toBe(`/services/${slug}`);
    });
  });
});

describe('Services — claim control (Doc 02)', () => {
  it('the services copy makes no customer, certification, metric or track-record claim', () => {
    CLAIM_PATTERNS.forEach((pattern) => expect(ALL_SERVICES_COPY).not.toMatch(pattern));
    expect(SERVICES_META.description).not.toMatch(/clients?|customers?|certif|guarantee/i);
  });

  it('publishes no email address in the services copy — enquiries route through Contact', () => {
    expect(ALL_SERVICES_COPY).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });
});

describe('Services index — rendering', () => {
  it('renders the canonical capability statement as its H1 and intro', async () => {
    renderAt('/services');
    expect(
      await screen.findByRole('heading', { level: 1, name: SERVICES_INDEX.heading }),
    ).toBeTruthy();
    expect(screen.getByText(SERVICES_INDEX.intro)).toBeTruthy();
  });

  it('renders exactly one H1 and a linear heading outline', async () => {
    const { container } = renderAt('/services');
    await screen.findByRole('heading', { level: 1 });
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    const levels = [...container.querySelectorAll('main h1, main h2')].map((h) =>
      Number(h.tagName[1]),
    );
    levels.forEach((level, i) => {
      if (i > 0) expect(level - levels[i - 1]).toBeLessThanOrEqual(1);
    });
  });

  it('lists all seven areas with a title link and a View service link to each detail page', async () => {
    renderAt('/services');
    await screen.findByRole('heading', { level: 1 });
    SERVICES.forEach((service) => {
      const href = serviceRoute(service.slug);
      const titleLink = screen.getByRole('link', { name: service.title });
      expect(titleLink.getAttribute('href')).toBe(href);
      const ctaLinks = screen
        .getAllByRole('link', { name: SERVICES_INDEX.itemCta })
        .filter((link) => link.getAttribute('href') === href);
      expect(ctaLinks).toHaveLength(1);
      expect(screen.getByText(service.lead)).toBeTruthy();
    });
  });

  it('points its enquiry CTA at the Contact page’s General Enquiries section', async () => {
    renderAt('/services');
    await screen.findByRole('heading', { level: 1 });
    // Two "Talk to us" links render on this page — the global header CTA
    // and this page's own enquiry section — and both must name the same
    // target; a page-level CTA drifting from the header's is the failure
    // this test exists to catch.
    const ctas = screen.getAllByRole('link', { name: SERVICES_CTA.cta });
    expect(ctas).toHaveLength(2);
    ctas.forEach((cta) => expect(cta.getAttribute('href')).toBe(CONTACT_GENERAL_ENQUIRIES_PATH));
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: SERVICES_CTA.cta }),
    ).toBeTruthy();
  });

  it('sets the Services title and description', async () => {
    renderAt('/services');
    await screen.findByRole('heading', { level: 1 });
    expect(document.title).toBe(SERVICES_META.title);
    expect(document.querySelector('meta[name="description"]').getAttribute('content')).toBe(
      SERVICES_META.description,
    );
  });

  it('makes no unapproved claim anywhere in main', async () => {
    const { container } = renderAt('/services');
    await screen.findByRole('heading', { level: 1 });
    const text = container.querySelector('main').textContent;
    CLAIM_PATTERNS.forEach((pattern) => expect(text).not.toMatch(pattern));
  });

  it('navigates from an area title to its detail page', async () => {
    renderAt('/services');
    const link = await screen.findByRole('link', { name: 'Application Security' });
    await userEvent.click(link);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Application Security' }),
    ).toBeTruthy();
  });

  it('has no axe violations', async () => {
    const { container } = renderAt('/services');
    await screen.findByRole('heading', { level: 1 });
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });
});

describe('Service Detail — rendering', () => {
  it.each(SERVICES.map((service) => [service.title, service]))(
    '%s renders its scope, deliverables and engagement shape',
    async (_title, service) => {
      renderAt(serviceRoute(service.slug));
      expect(
        await screen.findByRole('heading', { level: 1, name: service.title }),
      ).toBeTruthy();
      service.scope.forEach((paragraph) => expect(screen.getByText(paragraph)).toBeTruthy());
      service.deliverables.forEach((item) => expect(screen.getByText(item)).toBeTruthy());
      expect(screen.getByText(service.engagement)).toBeTruthy();
      expect(document.title).toBe(serviceTitle(service));
    },
  );

  it('renders exactly one H1 and a linear heading outline', async () => {
    const { container } = renderAt('/services/security-engineering');
    await screen.findByRole('heading', { level: 1 });
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    const levels = [...container.querySelectorAll('main h1, main h2')].map((h) =>
      Number(h.tagName[1]),
    );
    levels.forEach((level, i) => {
      if (i > 0) expect(level - levels[i - 1]).toBeLessThanOrEqual(1);
    });
  });

  it('links to the other six areas and back to the index, never to itself', async () => {
    renderAt('/services/security-engineering');
    await screen.findByRole('heading', { level: 1 });
    const main = screen.getByRole('main');
    SERVICES.filter((service) => service.slug !== 'security-engineering').forEach((other) => {
      const link = within(main).getByRole('link', { name: other.title });
      expect(link.getAttribute('href')).toBe(serviceRoute(other.slug));
    });
    expect(within(main).queryByRole('link', { name: 'Security Engineering' })).toBeNull();
    expect(within(main).getByRole('link', { name: 'All services' }).getAttribute('href')).toBe(
      '/services',
    );
  });

  it('makes no unapproved claim anywhere in main', async () => {
    const { container } = renderAt('/services/vulnerability-management');
    await screen.findByRole('heading', { level: 1 });
    const text = container.querySelector('main').textContent;
    CLAIM_PATTERNS.forEach((pattern) => expect(text).not.toMatch(pattern));
  });

  it('has no axe violations', async () => {
    const { container } = renderAt('/services/identity-access-security');
    await screen.findByRole('heading', { level: 1 });
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });

  it('renders the application 404 for an unknown service slug', async () => {
    renderAt('/services/not-a-service');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'This page doesn’t exist.' }),
    ).toBeTruthy();
    expect(document.title).toBe('Page Not Found | Valida');
  });
});

describe('the enquiry route target (P-02/P-03)', () => {
  it('the shared CTA target names the section the Contact page renders', async () => {
    expect(CONTACT_GENERAL_ENQUIRIES_PATH).toBe(`/contact#${GENERAL_ENQUIRIES_ID}`);
    renderAt('/contact');
    await screen.findByRole('heading', { level: 1, name: /^Contact$/ });
    const section = document.getElementById(GENERAL_ENQUIRIES_ID);
    expect(section).toBeTruthy();
    expect(
      within(section).getByRole('heading', { level: 2, name: 'General Enquiries' }),
    ).toBeTruthy();
  });

  it('keeps general enquiries and recruitment visibly separate on Contact', async () => {
    renderAt('/contact');
    await screen.findByRole('heading', { level: 1, name: /^Contact$/ });
    const general = document.getElementById(GENERAL_ENQUIRIES_ID);
    // F1: the general section now publishes its own mailbox, labelled as
    // what it is — the interim "no general mailbox" position is retired.
    expect(general.textContent).toMatch(/general enquiries mailbox/i);
    expect(general.textContent).not.toMatch(/does not publish a general-enquiries email address/i);
    const generalMailtos = [...general.querySelectorAll('a[href^="mailto:"]')].map((a) =>
      a.getAttribute('href'),
    );
    expect(generalMailtos).toEqual(['mailto:info@cybervalida.com']);
    // The page publishes exactly two mailboxes, one in each section.
    const main = screen.getByRole('main');
    const mailtos = [...main.querySelectorAll('a[href^="mailto:"]')].map((a) =>
      a.getAttribute('href'),
    );
    expect([...new Set(mailtos)]).toEqual([
      'mailto:info@cybervalida.com',
      'mailto:careers@cybervalida.com',
    ]);
    expect(main.textContent).toMatch(/recruitment mailbox/i);
  });
});
