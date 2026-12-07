import { CONTACT_GENERAL_ENQUIRIES_PATH, ROUTES } from '../../../routes/paths.js';

/**
 * Primary navigation.
 *
 * Doc 04 section 7 defined the Phase 1 navigation as Home, About and
 * Careers, and Doc 04 section 8 forbade adding Job Detail, Apply, Privacy,
 * Legal, Services, Cybersecurity or Contact here.
 *
 * Proposal 1 of the UI/UX review (P-02), approved by the owner 2026-12-02,
 * supersedes that prohibition for Services only: the client path now
 * exists, and the header serves both audiences. Job Detail, Apply, Privacy,
 * Legal and Contact remain excluded; Privacy and Legal live in the footer
 * as secondary navigation (Doc 04 section 9).
 *
 * Proposal 4 (roadmap item B1), approved by the owner 2026-12-06, adds
 * Products on the same basis: the products path now exists, and the
 * products UX requirements (UX-01) fix its place between Services and
 * Careers. The order is Home, About, Services, Products, Careers; the
 * exclusions above are unchanged — in particular Contact stays out of the
 * primary navigation, because the header CTA already names that route.
 *
 * The logo additionally returns Home per Doc 05 section 10. Labels are the
 * canonical strings from Document 06 section 8, with "Services" naming the
 * route Proposal 1 created.
 */
export const PRIMARY_NAV = [
  // `end` so Home is active only at exactly "/", not on every nested route.
  { to: ROUTES.HOME, label: 'Home', end: true },
  { to: ROUTES.ABOUT, label: 'About', end: false },
  // Services stays active across /services/:serviceSlug.
  { to: ROUTES.SERVICES, label: 'Services', end: false },
  // Products stays active across /products/:productSlug.
  { to: ROUTES.PRODUCTS, label: 'Products', end: false },
  // Careers stays active across /careers/:jobSlug and .../apply.
  { to: ROUTES.CAREERS, label: 'Careers', end: false },
];

/**
 * Header CTA.
 *
 * Phase 1 carried "Explore Careers" here (Doc 05 section 12, Doc 06
 * section 8), which duplicated the Careers navigation entry and left the
 * header's most valuable slot with no client destination (P-02). Proposal
 * 1, approved by the owner 2026-12-02, makes the global CTA the client
 * enquiry route instead: "Talk to us", to the Contact page's General
 * Enquiries section. Careers keeps its own primary-navigation entry and
 * its page-level CTAs, so neither audience loses its route.
 *
 * "View Open Roles" remains unused: it is reserved for an actively
 * recruiting context, and Doc 05 section 12 forbids a misleading global
 * CTA.
 */
export const HEADER_CTA = { to: CONTACT_GENERAL_ENQUIRIES_PATH, label: 'Talk to us' };
