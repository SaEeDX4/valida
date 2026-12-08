/**
 * The measurement allowlist — roadmap item D3 (Option B: first-party,
 * cookie-less, aggregate-at-write; design in the D3 audit & options paper).
 *
 * This module is the whole contract between the site's beacon and the API,
 * stated once, on the server side, where it cannot be widened by a client:
 *
 *   - three event names, no others;
 *   - for each event, exactly the routes that event may carry;
 *   - a payload of exactly two string fields, `event` and `route`.
 *
 * Anything outside this shape is dropped by the endpoint — not stored, not
 * counted, not answered with an error that would teach a prober the rules.
 * The route shapes mirror the public route table (frontend routes/paths.js):
 * the static routes by name, and the three slug routes by shape. A slug is
 * validated by SHAPE only (lowercase, hyphenated, bounded) — the counter
 * never looks a slug up, so a well-shaped slug for a page that does not
 * exist can be counted but never mistaken for stored visitor data: a route
 * is a public fact about the site, not a fact about the visitor.
 *
 * What is deliberately NOT here: no field for a visitor address, a user
 * agent, a referrer, a timestamp finer than the day, or any identifier.
 * The payload cannot carry them because the shape has no room for them.
 */

export const ANALYTICS_EVENTS = Object.freeze(['pageview', 'enquiry_mailto_click', 'product_outbound_click']);

/** The pageview routes stated exactly — the public static route table. */
export const STATIC_PAGEVIEW_ROUTES = Object.freeze([
  '/',
  '/about',
  '/services',
  '/products',
  '/careers',
  '/contact',
  '/privacy',
  '/legal',
  '/how-we-build',
  '/disclosure',
]);

/**
 * The one page the enquiry step (funnel step 1.4) can happen on: the mailto
 * link lives in the Contact page's General Enquiries section, so the event
 * carries that page as its route.
 */
export const ENQUIRY_MAILTO_ROUTE = '/contact';

/**
 * The product click-through step (funnel step 2.3) carries its TARGET, never
 * a full external URL: the detail page's outbound links are exactly
 * eagergo.com (twice) and eagergo.com/privacy (once), a set the Products
 * page's own tests pin.
 */
export const PRODUCT_OUTBOUND_ROUTES = Object.freeze(['eagergo.com', 'eagergo.com/privacy']);

const MAX_ROUTE_LENGTH = 128;

/** A public slug: lowercase words joined by single hyphens, bounded. */
const SLUG_PATTERN = '[a-z0-9]+(?:-[a-z0-9]+)*';
const SLUG_ROUTE_PATTERNS = Object.freeze([
  new RegExp(`^/services/${SLUG_PATTERN}$`),
  new RegExp(`^/products/${SLUG_PATTERN}$`),
  new RegExp(`^/careers/${SLUG_PATTERN}$`),
  new RegExp(`^/careers/${SLUG_PATTERN}/apply$`),
]);

/** True when `route` is a page the beacon may report a view of. */
export function isPageviewRoute(route) {
  if (typeof route !== 'string' || route.length === 0 || route.length > MAX_ROUTE_LENGTH) return false;
  if (STATIC_PAGEVIEW_ROUTES.includes(route)) return true;
  return SLUG_ROUTE_PATTERNS.some((pattern) => pattern.test(route));
}

const ROUTE_VALIDATORS = Object.freeze({
  pageview: isPageviewRoute,
  enquiry_mailto_click: (route) => route === ENQUIRY_MAILTO_ROUTE,
  product_outbound_click: (route) => PRODUCT_OUTBOUND_ROUTES.includes(route),
});

/**
 * Validates one decoded beacon payload. Returns the { event, route } pair
 * to count, or null when the payload is outside the allowlist and must be
 * dropped. Strict about shape: a non-object, an array, a missing field, an
 * extra field, a non-string value or an unknown event/route all drop.
 */
export function validateAnalyticsPayload(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  const keys = Object.keys(value);
  if (keys.length !== 2 || !Object.hasOwn(value, 'event') || !Object.hasOwn(value, 'route')) return null;
  const { event, route } = value;
  if (typeof event !== 'string' || typeof route !== 'string') return null;
  const validateRoute = ROUTE_VALIDATORS[event];
  if (!validateRoute || !validateRoute(route)) return null;
  return { event, route };
}
