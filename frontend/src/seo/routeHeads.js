import { ABOUT_META } from '../pages/AboutPage.content.js';
import { CONTACT_META } from '../pages/ContactPage.content.js';
import { CAREERS_META } from '../pages/CareersPage.content.js';
import { HOME_META } from '../pages/HomePage.content.js';
import { LEGAL_META } from '../pages/LegalPage.content.js';
import { PRIVACY_META } from '../pages/PrivacyPage.content.js';
import { SERVICES, SERVICES_META, serviceDescription, serviceTitle } from '../pages/ServicesPage.content.js';
import { PRODUCTS, PRODUCTS_META, productDescription, productTitle } from '../pages/ProductsPage.content.js';
import { HOW_WE_BUILD_META } from '../pages/HowWeBuildPage.content.js';
import { DISCLOSURE_META } from '../pages/DisclosurePage.content.js';
import { jobDetailDescription, jobDetailTitle } from '../pages/JobDetailPage.content.js';
import { applyTitle } from '../pages/ApplyPage.content.js';
import { isJobClosed, isJobOpen } from '../features/jobs/utils/formatJob.js';
import { ROUTES, jobRoute, productRoute, serviceRoute } from '../routes/paths.js';
import { ROBOTS } from './head.js';

/**
 * What each public route — in each of its states — says about itself in the
 * <head> (C4). The pages render these through PageMeta; the document server
 * renders the same objects into the initial HTML. One table, so the two can
 * only agree.
 *
 * Every title and description is the Document 06 copy already used since
 * A4/A5 (the *.content.js modules); nothing new is written here.
 *
 * Title patterns: Document 06 (sections 11, 54, 77, 94, 109, 155, 170, 179) is
 * the single authority for every page title. The different title strings of
 * Document 16 sections 85-86 are superseded by owner decision OD-2026-11-09-01
 * (docs/review/OWNER_DECISION_2026-11-09-01_C4_RECRUITMENT_ORIGIN_TITLES_SOCIAL.md);
 * the other Document 16 SEO requirements still apply.
 */

/** The indexable static routes (Doc 16 section 78; Contact: owner approval A-4, 2026-11-24; Services: Proposal 1, owner approval 2026-12-02; Products: Proposal 4, owner approval 2026-12-06; How We Build: Proposal 5, roadmap item C2, 2026-12-06; Disclosure: Proposal 6, roadmap item C1, 2026-12-06). */
export const STATIC_HEADS = Object.freeze({
  HOME: Object.freeze({ ...HOME_META, path: ROUTES.HOME }),
  ABOUT: Object.freeze({ ...ABOUT_META, path: ROUTES.ABOUT }),
  SERVICES: Object.freeze({ ...SERVICES_META, path: ROUTES.SERVICES }),
  PRODUCTS: Object.freeze({ ...PRODUCTS_META, path: ROUTES.PRODUCTS }),
  HOW_WE_BUILD: Object.freeze({ ...HOW_WE_BUILD_META, path: ROUTES.HOW_WE_BUILD }),
  DISCLOSURE: Object.freeze({ ...DISCLOSURE_META, path: ROUTES.DISCLOSURE }),
  CAREERS: Object.freeze({ ...CAREERS_META, path: ROUTES.CAREERS }),
  PRIVACY: Object.freeze({ ...PRIVACY_META, path: ROUTES.PRIVACY }),
  LEGAL: Object.freeze({ ...LEGAL_META, path: ROUTES.LEGAL }),
  CONTACT: Object.freeze({ ...CONTACT_META, path: ROUTES.CONTACT }),
});

export const STATIC_HEAD_BY_PATH = Object.freeze({
  [ROUTES.HOME]: STATIC_HEADS.HOME,
  [ROUTES.ABOUT]: STATIC_HEADS.ABOUT,
  [ROUTES.SERVICES]: STATIC_HEADS.SERVICES,
  [ROUTES.PRODUCTS]: STATIC_HEADS.PRODUCTS,
  [ROUTES.HOW_WE_BUILD]: STATIC_HEADS.HOW_WE_BUILD,
  [ROUTES.DISCLOSURE]: STATIC_HEADS.DISCLOSURE,
  [ROUTES.CAREERS]: STATIC_HEADS.CAREERS,
  [ROUTES.PRIVACY]: STATIC_HEADS.PRIVACY,
  [ROUTES.LEGAL]: STATIC_HEADS.LEGAL,
  [ROUTES.CONTACT]: STATIC_HEADS.CONTACT,
});

/**
 * Service Detail heads (Proposal 1). The seven areas are fixed content, not
 * API data, so each is indexable and self-canonical like a static route; an
 * unknown slug is not a service and gets no head here — the document server
 * answers it with NOT_FOUND_HEAD, and the page renders the 404 state.
 */
export function serviceDetailHead(service) {
  return Object.freeze({
    title: serviceTitle(service),
    description: serviceDescription(service),
    path: serviceRoute(service.slug),
  });
}

export const SERVICE_HEAD_BY_PATH = Object.freeze(
  Object.fromEntries(SERVICES.map((service) => [serviceRoute(service.slug), serviceDetailHead(service)])),
);

/**
 * Product Detail heads (Proposal 4). The products are fixed content, like
 * the services, so each listed product is indexable and self-canonical; an
 * unknown slug gets no head here — the document server answers it with
 * NOT_FOUND_HEAD, and the page renders the 404 state.
 */
export function productDetailHead(product) {
  return Object.freeze({
    title: productTitle(product),
    description: productDescription(product),
    path: productRoute(product.slug),
  });
}

export const PRODUCT_HEAD_BY_PATH = Object.freeze(
  Object.fromEntries(PRODUCTS.map((product) => [productRoute(product.slug), productDetailHead(product)])),
);

/** Unknown route, and an unknown / Draft / Archived Job (Doc 16 sections 115-120). */
export const NOT_FOUND_HEAD = Object.freeze({ title: 'Page Not Found | Valida', robots: ROBOTS.NOINDEX_FOLLOW });

/**
 * The Recruitment Admin application (E2; Doc 11 s254, Doc 12 s23). Never indexed and
 * never followed; robots directives are not authentication — the API enforces that.
 */
export const ADMIN_HEAD = Object.freeze({ title: 'Valida Admin', robots: 'noindex, nofollow' });

/** Job Detail while the Job loads (client only; unchanged from C2). */
export const JOB_LOADING_HEAD = Object.freeze({ title: 'Careers at Valida' });

/** Job Detail when the Jobs API failed or answered malformed data — not a 404 (Doc 16 section 259). */
export const JOB_ERROR_HEAD = Object.freeze({ title: 'Careers at Valida', robots: ROBOTS.NOINDEX_FOLLOW });

/**
 * Job Detail for a public Job.
 *   OPEN    indexable, self-canonical; JobPosting when its inputs exist
 *           (Doc 16 sections 124-136; withheld today, see src/seo/jobPosting.js).
 *   CLOSED  visible at its stable URL, "noindex, follow", no JobPosting
 *           (sections 121-123, 140).
 */
export function jobDetailHead(job) {
  const base = {
    title: jobDetailTitle(job.title),
    description: jobDetailDescription(job.title),
    path: jobRoute(job.slug),
  };
  if (isJobOpen(job)) return { ...base, jobPosting: job };
  if (isJobClosed(job)) return { ...base, robots: ROBOTS.NOINDEX_FOLLOW };
  return { ...base, robots: ROBOTS.NOINDEX_FOLLOW };
}

/** Apply: always "noindex, follow" (Doc 16 section 79, SEO-017) and never JobPosting (section 125). */
export const APPLY_PENDING_HEAD = Object.freeze({ title: 'Apply | Valida', robots: ROBOTS.NOINDEX_FOLLOW });

export function applyHead(job) {
  return { title: applyTitle(job.title), robots: ROBOTS.NOINDEX_FOLLOW };
}
