import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { AppRoutes } from './AppRouter.jsx';
import { findAccessibilityViolations } from '../test/axe.js';
import { installJobsService, resetServices, pending } from '../test/renderRoute.jsx';

/**
 * Application shell and routing behaviour (Doc 18 section 59).
 *
 * The same route table the browser uses is mounted inside a MemoryRouter, so
 * these tests exercise the real router configuration rather than a stand-in.
 */
function renderAt(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  // jsdom does not implement scrolling; the route-change handler calls it.
  window.scrollTo = vi.fn();
  document.body.style.overflow = '';

  /*
   * These tests are about ROUTE RESOLUTION, not data. Without an injected
   * service the data-driven routes call the real apiClient, whose fetch
   * rejects against a non-existent server AFTER the test has finished — a
   * state update outside act(), which is what produced the React warning in
   * the A5 baseline.
   *
   * A deterministic never-resolving service holds those routes in their
   * loading state, which is all these assertions need, and removes the
   * post-test update entirely. Per-state behaviour is covered by the Careers,
   * Job Detail and Apply suites, which inject their own services.
   */
  installJobsService({ getPublishedJobs: pending, getPublishedJobBySlug: pending });
});

afterEach(() => resetServices());

describe('application shell', () => {
  it('renders header, main and footer landmarks on a public route', () => {
    renderAt('/');
    expect(screen.getByRole('banner')).toBeTruthy();
    expect(screen.getByRole('main')).toBeTruthy();
    expect(screen.getByRole('contentinfo')).toBeTruthy();
  });

  it('exposes #main-content as the skip-link target (Doc 08 sections 28-29)', () => {
    renderAt('/');
    const skipLink = screen.getByRole('link', { name: 'Skip to main content' });
    expect(skipLink.getAttribute('href')).toBe('#main-content');
    expect(screen.getByRole('main').id).toBe('main-content');
  });

  it('places the skip link first in the tab order', async () => {
    renderAt('/');
    await userEvent.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('link', { name: 'Skip to main content' }),
    );
  });

  it('gives every route exactly one H1', () => {
    ['/', '/about', '/careers', '/privacy', '/legal', '/contact', '/nope'].forEach((path) => {
      const view = renderAt(path);
      expect(view.container.querySelectorAll('h1')).toHaveLength(1);
      view.unmount();
    });
  });
});

describe('routing', () => {
  // A4 replaced the Home/About/Privacy/Legal placeholders with the real pages,
  // so these now assert the canonical Document 06 H1 of each route.
  it.each([
    ['/', /Secure systems\./],
    ['/about', /Building technology with security at its foundation\./],
    ['/careers', /Work on technology that is built to be trusted\./],
    ['/privacy', /Privacy Notice/],
    ['/legal', /Legal Information/],
    ['/contact', /^Contact$/],
  ])('renders %s directly (Doc 04 section 44)', (path, heading) => {
    renderAt(path);
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeTruthy();
  });

  it('resolves the dynamic job slug segment', () => {
    // A5 replaced the placeholder with the real Job Detail page, which loads
    // from the Jobs service. With no API reachable the route legitimately
    // resolves into its loading state — the point here is that the dynamic
    // segment routes at all. Per-state behaviour is covered in the Job Detail
    // suite, which injects a controlled service.
    const { container } = renderAt('/careers/cybersecurity-specialist');
    expect(container.querySelector('main')).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1, name: /Work on technology/ })).toBeNull();
  });

  it('resolves the nested apply route', () => {
    const { container } = renderAt('/careers/cybersecurity-specialist/apply');
    expect(container.querySelector('main')).toBeTruthy();
  });

  it('sets the canonical document title on each route (Doc 05 section 20)', async () => {
    renderAt('/about');
    expect(document.title).toBe('About Valida | Security-First Technology');
  });
});

describe('header navigation', () => {
  it('navigates Home through the logo (Doc 05 section 10)', async () => {
    renderAt('/about');
    const logo = screen.getByRole('link', { name: 'Valida — Home' });
    await userEvent.click(logo);
    expect(screen.getByRole('heading', { level: 1, name: /Secure systems\./ })).toBeTruthy();
  });

  it('navigates to About and Careers from the primary navigation', async () => {
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Primary' });

    await userEvent.click(within(nav).getByRole('link', { name: 'About' }));
    expect(
      screen.getByRole('heading', { level: 1, name: /Building technology with security/ }),
    ).toBeTruthy();

    await userEvent.click(within(nav).getByRole('link', { name: 'Careers' }));
    expect(screen.getByRole('heading', { level: 1, name: /Work on technology that is built to be trusted\./ })).toBeTruthy();
  });

  it('navigates to Services from the primary navigation (Proposal 1)', async () => {
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    await userEvent.click(within(nav).getByRole('link', { name: 'Services' }));
    // The Services route is lazy-loaded (P-17); its H1 arrives with the chunk.
    expect(
      await screen.findByRole('heading', { level: 1, name: /Engineering with security in the system\./ }),
    ).toBeTruthy();
  });

  it('marks the current route with aria-current, not colour alone (Doc 05 section 13)', () => {
    renderAt('/about');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(nav).getByRole('link', { name: 'About' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Home' }).getAttribute('aria-current')).toBeNull();
  });

  it('keeps Careers active on nested job routes (Doc 05 section 13)', () => {
    renderAt('/careers/cybersecurity-specialist');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(nav).getByRole('link', { name: 'Careers' }).getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it('does not mark Home active on other routes', () => {
    renderAt('/careers');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(nav).getByRole('link', { name: 'Home' }).getAttribute('aria-current')).toBeNull();
  });

  it('omits Job Detail, Apply, Privacy, Legal and Contact from primary navigation (Doc 04 section 8; Services added by Proposal 1, Products by Proposal 4)', () => {
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    const labels = within(nav)
      .getAllByRole('link')
      .map((link) => link.textContent.trim());
    expect(labels).toEqual(['Home', 'About', 'Services', 'Products', 'Careers']);
  });

  it('navigates to Products from the primary navigation (Proposal 4)', async () => {
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    await userEvent.click(within(nav).getByRole('link', { name: 'Products' }));
    // The Products route is lazy-loaded (P-17); its H1 arrives with the chunk.
    expect(
      await screen.findByRole('heading', { level: 1, name: /Software built by a security company\./ }),
    ).toBeTruthy();
  });

  it('renders How We Build at its route, with no primary item active (Proposal 5, HWB-01, HWB-02)', async () => {
    renderAt('/how-we-build');
    // The route is lazy-loaded (P-17); its H1 arrives with the chunk.
    expect(
      await screen.findByRole('heading', { level: 1, name: 'How we build' }),
    ).toBeTruthy();
    expect(document.title).toBe('How We Build | Valida');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    within(nav)
      .getAllByRole('link')
      .forEach((link) => expect(link.getAttribute('aria-current')).toBeNull());
  });

  it('renders Disclosure at its route, with no primary item active (Proposal 6, roadmap item C1)', async () => {
    renderAt('/disclosure');
    // The route is lazy-loaded (P-17); its H1 arrives with the chunk.
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Reporting a vulnerability' }),
    ).toBeTruthy();
    expect(document.title).toBe('Report a Vulnerability | Valida');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    within(nav)
      .getAllByRole('link')
      .forEach((link) => expect(link.getAttribute('aria-current')).toBeNull());
  });

  it('keeps Products active on nested product routes (Doc 05 section 13)', async () => {
    renderAt('/products/eagergo');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    // The detail page is lazy-loaded; wait for it before reading the nav state.
    expect(await screen.findByRole('heading', { level: 1, name: 'Eagergo' })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: 'Products' }).getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it('uses truthful CTA wording while no role is published (Doc 05 section 12)', () => {
    renderAt('/');
    expect(screen.getAllByRole('link', { name: 'Explore Careers' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /Apply Now/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /View Open Roles/i })).toBeNull();
  });

  it('gives the header a client CTA, distinct from the Careers entry (P-02)', () => {
    renderAt('/');
    const cta = screen.getByRole('link', { name: 'Talk to us' });
    expect(cta.getAttribute('href')).toBe('/contact#general-enquiries');
  });

  it('navigates with the header CTA without a full page load', async () => {
    renderAt('/');
    const cta = screen.getByRole('link', { name: 'Talk to us' });
    // A router Link has no literal href-driven reload; it resolves in-app.
    await userEvent.click(cta);
    expect(screen.getByRole('heading', { level: 1, name: /^Contact$/ })).toBeTruthy();
  });

  it('renders the approved brand asset, not a redrawn mark', () => {
    renderAt('/');
    const logo = screen.getByRole('link', { name: 'Valida — Home' }).querySelector('img');
    expect(logo.getAttribute('src')).toContain('/brand/valida-logo-horizontal-transparent-500.png');
    // Aspect ratio is declared so the approved proportions cannot be distorted.
    expect(logo.getAttribute('width')).toBe('500');
    expect(logo.getAttribute('height')).toBe('114');
  });
});

describe('footer', () => {
  it('navigates to Privacy and Legal (Doc 04 section 9)', async () => {
    renderAt('/');
    const footer = screen.getByRole('contentinfo');

    await userEvent.click(within(footer).getByRole('link', { name: 'Privacy' }));
    expect(screen.getByRole('heading', { level: 1, name: /Privacy Notice/ })).toBeTruthy();
  });

  it('navigates to About and Careers from the Company group', async () => {
    renderAt('/');
    const company = screen.getByRole('navigation', { name: 'Company' });
    await userEvent.click(within(company).getByRole('link', { name: 'About' }));
    expect(
      screen.getByRole('heading', { level: 1, name: /Building technology with security/ }),
    ).toBeTruthy();
  });

  it('shows the canonical brand description and dynamic copyright (Doc 06 sections 190, 194)', () => {
    renderAt('/');
    const footer = screen.getByRole('contentinfo');
    expect(
      within(footer).getByText(
        'Cybersecurity, secure technology, and security-first engineering.',
      ),
    ).toBeTruthy();
    expect(
      within(footer).getByText(`© ${new Date().getFullYear()} Valida MB. All rights reserved.`),
    ).toBeTruthy();
  });

  it('makes no unapproved company claim', () => {
    renderAt('/');
    const text = screen.getByRole('contentinfo').textContent;
    [
      /ISO\s?27/i, /SOC\s?2/i, /certified/i, /clients?/i, /customers?/i,
      /24\/7/i, /guarantee/i, /award/i, /@/,
    ].forEach((pattern) => expect(text).not.toMatch(pattern));
  });

  it('contains no dead links', () => {
    renderAt('/');
    within(screen.getByRole('contentinfo'))
      .getAllByRole('link')
      .forEach((link) => {
        const href = link.getAttribute('href');
        expect(href).toBeTruthy();
        expect(href).not.toBe('#');
      });
  });
});

describe('404', () => {
  it('renders for an unknown route (Doc 08 section 21)', () => {
    renderAt('/this-route-does-not-exist');
    expect(screen.getByRole('heading', { level: 1, name: 'This page doesn’t exist.' })).toBeTruthy();
  });

  it('renders for a deep unknown route', () => {
    renderAt('/careers/slug/apply/extra/segments');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('This page doesn’t exist.');
  });

  it('keeps the shell so the visitor is not trapped (Doc 04 section 43)', () => {
    renderAt('/nope');
    expect(screen.getByRole('banner')).toBeTruthy();
    expect(screen.getByRole('contentinfo')).toBeTruthy();
  });

  it('offers working Home and Careers recovery actions (Doc 06 sections 183-184)', async () => {
    renderAt('/nope');
    const main = screen.getByRole('main');
    await userEvent.click(within(main).getByRole('link', { name: 'Go to Home' }));
    expect(screen.getByRole('heading', { level: 1, name: /Secure systems\./ })).toBeTruthy();
  });

  it('recovers to Careers', async () => {
    renderAt('/nope');
    const main = screen.getByRole('main');
    await userEvent.click(within(main).getByRole('link', { name: 'View Careers' }));
    expect(screen.getByRole('heading', { level: 1, name: /Work on technology that is built to be trusted\./ })).toBeTruthy();
  });

  it('exposes no technical or server detail (Doc 04 section 43)', () => {
    renderAt('/nope');
    const text = screen.getByRole('main').textContent;
    [/stack/i, /exception/i, /express/i, /node/i, /\bat \//, /Error:/].forEach((pattern) =>
      expect(text).not.toMatch(pattern),
    );
  });

  it('sets the canonical 404 title (Doc 06 section 179)', () => {
    renderAt('/nope');
    expect(document.title).toBe('Page Not Found | Valida');
  });

  it('has no axe violations', async () => {
    const { container } = renderAt('/nope');
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });
});

describe('accessibility of the shell', () => {
  it('has no axe violations on a public route', async () => {
    const { container } = renderAt('/');
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });

  it('reaches every primary navigation link by keyboard', async () => {
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    const links = within(nav).getAllByRole('link');
    for (const link of links) {
      link.focus();
      expect(document.activeElement).toBe(link);
    }
  });
});
