/**
 * Canonical route constants.
 *
 * Doc 08 section 17: avoid repeated literal path construction across
 * components. Every navigation target in the application resolves through this
 * module so a path can never drift between the router and a link.
 *
 * Doc 04 sections 47-49: canonical URLs are lowercase, hyphen-separated, and
 * carry no trailing slash.
 */
export const ROUTES = {
  HOME: '/',
  ABOUT: '/about',
  SERVICES: '/services',
  SERVICE_DETAIL: '/services/:serviceSlug',
  PRODUCTS: '/products',
  PRODUCT_DETAIL: '/products/:productSlug',
  HOW_WE_BUILD: '/how-we-build',
  CAREERS: '/careers',
  JOB_DETAIL: '/careers/:jobSlug',
  APPLY: '/careers/:jobSlug/apply',
  PRIVACY: '/privacy',
  LEGAL: '/legal',
  CONTACT: '/contact',
  NOT_FOUND: '*',
};

/**
 * Builds a Job Detail path from a slug.
 *
 * Doc 08 section 18: dynamic slug values must be URL-encoded. API data is not
 * assumed safe for direct path interpolation, so encoding happens here rather
 * than at each call site.
 */
export function jobRoute(slug) {
  return `/careers/${encodeURIComponent(String(slug ?? ''))}`;
}

/** Builds an Apply path from a slug, with the same encoding guarantee. */
export function applyRoute(slug) {
  return `${jobRoute(slug)}/apply`;
}

/** Builds a Service Detail path from a slug, with the same encoding guarantee. */
export function serviceRoute(slug) {
  return `/services/${encodeURIComponent(String(slug ?? ''))}`;
}

/** Builds a Product Detail path from a slug, with the same encoding guarantee. */
export function productRoute(slug) {
  return `/products/${encodeURIComponent(String(slug ?? ''))}`;
}

/**
 * The Contact page's General Enquiries section (Proposal 1): the client
 * enquiry route every "Talk to us" call to action points at. The fragment
 * names the section id rendered by ContactPage; a test pins the two
 * together so the target can never drift from the section.
 */
export const CONTACT_GENERAL_ENQUIRIES_PATH = '/contact#general-enquiries';
