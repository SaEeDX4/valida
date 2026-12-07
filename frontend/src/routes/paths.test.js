import { describe, it, expect } from 'vitest';
import { ROUTES, jobRoute, applyRoute, serviceRoute, productRoute, CONTACT_GENERAL_ENQUIRIES_PATH, SECURITY_TXT_PATH } from './paths.js';

describe('route constants', () => {
  it('defines every canonical Phase 1 route (Doc 04 section 6)', () => {
    expect(ROUTES.HOME).toBe('/');
    expect(ROUTES.ABOUT).toBe('/about');
    expect(ROUTES.CAREERS).toBe('/careers');
    expect(ROUTES.JOB_DETAIL).toBe('/careers/:jobSlug');
    expect(ROUTES.APPLY).toBe('/careers/:jobSlug/apply');
    expect(ROUTES.PRIVACY).toBe('/privacy');
    expect(ROUTES.LEGAL).toBe('/legal');
  });

  it('defines the Services routes (Proposal 1, owner approval 2026-12-02)', () => {
    expect(ROUTES.SERVICES).toBe('/services');
    expect(ROUTES.SERVICE_DETAIL).toBe('/services/:serviceSlug');
    expect(ROUTES.CONTACT).toBe('/contact');
    // The client enquiry target: the Contact page's General Enquiries section.
    expect(CONTACT_GENERAL_ENQUIRIES_PATH).toBe('/contact#general-enquiries');
  });

  it('uses lowercase, hyphenated, trailing-slash-free paths (Doc 04 sections 47-49)', () => {
    Object.values(ROUTES)
      .filter((path) => path !== '*' && path !== '/')
      .forEach((path) => {
        // Dynamic segments such as :jobSlug are parameter names, not public
        // URL text; the value substituted at runtime is what must be lowercase.
        const staticPath = path.replace(/:[A-Za-z0-9]+/g, '');
        expect(staticPath).toBe(staticPath.toLowerCase());
        expect(path.endsWith('/')).toBe(false);
        expect(path).not.toContain('_');
        expect(path).not.toContain('.html');
      });
  });

  it('builds job and apply paths from a slug', () => {
    expect(jobRoute('cybersecurity-specialist')).toBe('/careers/cybersecurity-specialist');
    expect(applyRoute('cybersecurity-specialist')).toBe(
      '/careers/cybersecurity-specialist/apply',
    );
  });

  it('URL-encodes slugs so API data cannot break out of the path (Doc 08 section 18)', () => {
    // A slug containing a slash must not silently create an extra path segment.
    expect(jobRoute('a/b')).toBe('/careers/a%2Fb');
    expect(jobRoute('a b')).toBe('/careers/a%20b');
    expect(jobRoute('../admin')).toBe('/careers/..%2Fadmin');
    expect(applyRoute('a/b')).toBe('/careers/a%2Fb/apply');
  });

  it('does not produce "undefined" in a path when the slug is missing', () => {
    expect(jobRoute(undefined)).toBe('/careers/');
    expect(jobRoute(null)).toBe('/careers/');
  });

  it('builds service paths from a slug, with the same encoding guarantee', () => {
    expect(serviceRoute('security-engineering')).toBe('/services/security-engineering');
    expect(serviceRoute('a/b')).toBe('/services/a%2Fb');
    expect(serviceRoute(undefined)).toBe('/services/');
  });

  it('defines the Products routes (Proposal 4, owner approval 2026-12-06)', () => {
    expect(ROUTES.PRODUCTS).toBe('/products');
    expect(ROUTES.PRODUCT_DETAIL).toBe('/products/:productSlug');
  });

  it('defines the How We Build route (Proposal 5, roadmap item C2)', () => {
    expect(ROUTES.HOW_WE_BUILD).toBe('/how-we-build');
  });

  it('defines the Disclosure route and the security.txt path (Proposal 6, roadmap item C1)', () => {
    expect(ROUTES.DISCLOSURE).toBe('/disclosure');
    expect(SECURITY_TXT_PATH).toBe('/.well-known/security.txt');
  });

  it('builds product paths from a slug, with the same encoding guarantee', () => {
    expect(productRoute('eagergo')).toBe('/products/eagergo');
    expect(productRoute('a/b')).toBe('/products/a%2Fb');
    expect(productRoute(undefined)).toBe('/products/');
  });
});
