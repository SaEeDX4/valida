import { isValidJobSlug } from '../features/jobs/api/jobContract.js';
import { SERVICES } from '../pages/ServicesPage.content.js';
import { PRODUCTS } from '../pages/ProductsPage.content.js';
import { HWB_IDS } from '../pages/HowWeBuildPage.content.js';
import { DISCLOSURE_EMAIL } from '../pages/DisclosurePage.content.js';
import { ROUTES, SECURITY_TXT_PATH, jobRoute, productRoute, serviceRoute } from '../routes/paths.js';
import { absoluteUrl } from './siteConfig.js';

/**
 * /sitemap.xml and /robots.txt (C4) — Doc 16 sections 103-113, SEO-008…016 —
 * and /.well-known/security.txt (Proposal 6, roadmap item C1).
 *
 * All three are built per request by the document server from live data, so
 * publishing, closing or archiving a Job changes the sitemap at once
 * (section 108, SEO-012) with no rebuild.
 */

/**
 * Doc 16 section 105: the indexable static routes — the original six, plus
 * the Services index and the seven Service Detail pages (Proposal 1, owner
 * approval 2026-12-02), plus the Products index and the Product Detail
 * pages (Proposal 4, owner approval 2026-12-06), plus the How We Build
 * page (Proposal 5, roadmap item C2, 2026-12-06), plus the Disclosure
 * page (Proposal 6, roadmap item C1, 2026-12-06). Services, products, the
 * standard and the disclosure route are fixed content with stable URLs,
 * so they are listed exactly like the static routes.
 */
export const SITEMAP_STATIC_PATHS = Object.freeze([
  ROUTES.HOME,
  ROUTES.ABOUT,
  ROUTES.CAREERS,
  ROUTES.PRIVACY,
  ROUTES.LEGAL,
  ROUTES.CONTACT,
  ROUTES.SERVICES,
  ...SERVICES.map((service) => serviceRoute(service.slug)),
  ROUTES.PRODUCTS,
  ...PRODUCTS.map((product) => productRoute(product.slug)),
  ROUTES.HOW_WE_BUILD,
  ROUTES.DISCLOSURE,
]);

const xmlEscape = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/**
 * The sitemap: the static routes plus the Job Detail URL of every OPEN Job.
 *
 * `openJobSlugs` comes from GET /api/v1/jobs, which lists OPEN Jobs only —
 * Draft, Archived and Closed are never in it (sections 106-107). Apply, 404,
 * API and review URLs are never added (section 106). No <lastmod>: the public
 * API exposes no content-modification time, and the build time or request time
 * would be the meaningless timestamp section 109 forbids (SEO-013).
 *
 * A slug outside the public slug shape is skipped rather than written; the
 * caller is told how many were.
 */
export function buildSitemapXml({ siteOrigin, openJobSlugs = [] }) {
  if (!siteOrigin) throw new Error('buildSitemapXml needs the canonical origin');
  const seen = new Set();
  const jobPaths = [];
  let skipped = 0;
  for (const slug of openJobSlugs) {
    if (!isValidJobSlug(slug)) {
      skipped += 1;
      continue;
    }
    if (seen.has(slug)) continue; // one vacancy, one URL (SEO-039)
    seen.add(slug);
    jobPaths.push(jobRoute(slug));
  }
  const urls = [...SITEMAP_STATIC_PATHS, ...jobPaths].map((path) => absoluteUrl(siteOrigin, path));
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((loc) => `  <url><loc>${xmlEscape(loc)}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');
  return { xml, urls, skipped };
}

/**
 * robots.txt.
 *
 * Indexed (production) build:
 *   - nothing public is disallowed: not Home, About, Careers, Job Detail, Apply
 *     (it must stay crawlable for its noindex to be seen), CSS, JavaScript or
 *     the brand images (section 113, SEO-015);
 *   - /admin/ and /employee/ are discouraged (section 112). They are not
 *     protected by this file — authentication is the control (sections 83,
 *     SEO-016);
 *   - /api/ is discouraged EXCEPT the public Jobs read API, which the browser
 *     calls to render Careers and Job Detail. Blocking it would leave a
 *     rendering crawler with an error state instead of the role (section 113).
 *     A crawler only follows links; nothing here invites a POST;
 *   - the Sitemap line points at the canonical sitemap (section 111).
 *
 * Non-indexed (review) build: no Sitemap line (review URLs are never listed,
 * section 106) and NO blanket "Disallow: /". Every response is
 * "noindex, nofollow" instead (meta and X-Robots-Tag): Google documents that a
 * noindex rule is only seen on a page it is allowed to crawl.
 */
export function buildRobotsTxt({ indexing, siteOrigin }) {
  if (!indexing || !siteOrigin) {
    return [
      '# Valida: non-indexed build (review / testing). Every response carries',
      '# "noindex, nofollow"; crawling is not blocked so that the directive is seen.',
      'User-agent: *',
      'Allow: /',
      '',
    ].join('\n');
  }
  return [
    'User-agent: *',
    'Allow: /api/v1/jobs',
    'Disallow: /api/',
    'Disallow: /admin/',
    'Disallow: /employee/',
    '',
    `Sitemap: ${absoluteUrl(siteOrigin, '/sitemap.xml')}`,
    '',
  ].join('\n');
}

/**
 * The Expires value of the security.txt below: one year after the file's
 * publication on 2026-12-06, in the RFC 3339 form RFC 9116 requires.
 * The date is a fixed fact of the publication, not a value computed at
 * request time — a computed date would never lapse, and the field exists
 * to force a re-issue. Renewing it before it lapses is a dated
 * obligation of the security function, recorded in the roadmap.
 */
export const SECURITY_TXT_EXPIRES = '2027-12-06T00:00:00Z';

/**
 * /.well-known/security.txt (RFC 9116) — the machine-readable form of
 * the reporting route the Disclosure page states in prose.
 *
 *   - Contact is the disclosure address above; it is the only contact
 *     field, so a report has exactly one destination.
 *   - Policy points at the vulnerability-handling section of How We
 *     Build: the published handling process the Disclosure page also
 *     links back to (HWB-34b, HWB-34c), at the section's stable,
 *     test-pinned anchor (HWB-35).
 *   - Canonical is this file's own address on the canonical origin, so
 *     a copy served anywhere else is recognisably not the original.
 *
 * Unlike the sitemap, the file is served in every build mode: it states
 * a fact about the domain — where its security reports go — and that
 * fact does not change because a review build is serving it. The
 * document server passes the canonical origin when the build carries
 * none (see documentServer.js).
 */
export function buildSecurityTxt({ siteOrigin }) {
  if (!siteOrigin) throw new Error('buildSecurityTxt needs the canonical origin');
  return [
    '# Valida — where to report a security vulnerability in this website',
    '# or in a product that carries the Built by Valida badge. Reports',
    '# are handled under the process published at the Policy address.',
    `Contact: mailto:${DISCLOSURE_EMAIL}`,
    `Expires: ${SECURITY_TXT_EXPIRES}`,
    'Preferred-Languages: en',
    `Canonical: ${absoluteUrl(siteOrigin, SECURITY_TXT_PATH)}`,
    `Policy: ${absoluteUrl(siteOrigin, ROUTES.HOW_WE_BUILD)}#${HWB_IDS.vulnerabilities}`,
    '',
  ].join('\n');
}
