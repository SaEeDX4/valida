import { API_BASE_URL } from '../../config/env.js';

/**
 * The client half of the site's measurement (roadmap item D3, Option B:
 * first-party, cookie-less, aggregate-at-write).
 *
 * This module and its component exist to count, in aggregate, how the
 * public site is used — page views, the general-enquiries mailto click and
 * the outbound clicks to the product's own site — and for nothing else:
 *
 *   - It sends to ONE endpoint on the site's own API origin, already inside
 *     the Content-Security-Policy's connect-src. Nothing third-party is
 *     loaded, contacted or embedded; the site keeps the Privacy Notice's
 *     promise that it loads no external resources.
 *   - It sets and reads NO cookie and no storage of any kind, builds no
 *     identifier, and sends exactly two fields — an event name and a route,
 *     both from the fixed allowlist the server enforces. There is no field
 *     a visitor's address, agent string or referrer could travel in.
 *   - It respects the two standard opt-out signals a browser can send
 *     (Do Not Track and Global Privacy Control): when either is set,
 *     nothing is sent at all.
 *   - It is fire-and-forget: a keepalive fetch, and every failure —
 *     offline, blocked, refused — is swallowed. A measurement can never
 *     delay, break or error a page. The transport is fetch, deliberately
 *     NOT `navigator.sendBeacon`: sendBeacon cannot omit credentials (it
 *     attaches the API origin's cookies to the request), and its no-cors
 *     mode makes Chromium enforce the API's Cross-Origin-Resource-Policy
 *     on the response, logging a console error for every hit (both
 *     observed in the C5 browser suite, C5-22). A CORS-mode fetch with
 *     `credentials: 'omit'` and a CORS-safelisted text body meets both
 *     conditions — no cookie is sent, no preflight is needed, the
 *     response is readable, nothing is logged — and `keepalive` gives it
 *     the same survive-page-close behaviour sendBeacon exists for.
 *
 * The one deliberate divergence from house style: this module does NOT use
 * the shared API client. That client parses response envelopes and surfaces
 * failures to callers; a beacon has no response to parse (the endpoint
 * answers 204) and no caller that may ever see a failure.
 *
 * Naming note: this file is `beacon.js` inside the measurement feature
 * directory, never a dotted module name — the quality guards treat a dotted
 * measurement name in production source as a third-party tracker and fail
 * the build, which is exactly the tripwire this design wants kept.
 */

const EVENTS_URL = `${API_BASE_URL}/api/v1/events`;

/** The public static routes, mirrored from the route table (routes/paths.js). */
const STATIC_PAGEVIEW_ROUTES = new Set([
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

/** A public slug: lowercase words joined by single hyphens (as the server checks). */
const SLUG_PATTERN = '[a-z0-9]+(?:-[a-z0-9]+)*';
const SLUG_ROUTE_PATTERNS = [
  new RegExp(`^/services/${SLUG_PATTERN}$`),
  new RegExp(`^/products/${SLUG_PATTERN}$`),
  new RegExp(`^/careers/${SLUG_PATTERN}$`),
  new RegExp(`^/careers/${SLUG_PATTERN}/apply$`),
];

/**
 * The pageview route for a browser pathname, or null when the pathname is
 * not a public page the counters cover — the Admin surface, the catch-all
 * and anything malformed are never counted. The pathname only: a query
 * string or fragment is never sent, so nothing a visitor typed into a URL
 * can reach the counters.
 */
export function pageviewRouteForPathname(pathname) {
  if (typeof pathname !== 'string') return null;
  if (STATIC_PAGEVIEW_ROUTES.has(pathname)) return pathname;
  return SLUG_ROUTE_PATTERNS.some((pattern) => pattern.test(pathname)) ? pathname : null;
}

/**
 * The Contact page's General Enquiries address, as the mailto href carries
 * it. The click on it is funnel step 1.4 — the one enquiry action the site
 * offers that leaves no record of its own, which is why it is counted.
 */
const GENERAL_ENQUIRIES_MAILTO = 'mailto:info@cybervalida.com';

/**
 * The funnel-click event for an anchor, or null when the anchor is not one
 * of the counted clicks. The outbound product clicks (funnel step 2.3)
 * carry their TARGET as the route — a bare host or host-plus-path from the
 * fixed set the server allows, never the full href.
 */
export function clickEventForAnchor(anchor) {
  const href = anchor?.getAttribute?.('href') ?? '';
  if (href === GENERAL_ENQUIRIES_MAILTO) return { event: 'enquiry_mailto_click', route: '/contact' };
  let url;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.hostname !== 'eagergo.com') return null;
  if (url.pathname === '' || url.pathname === '/') return { event: 'product_outbound_click', route: 'eagergo.com' };
  if (url.pathname === '/privacy') return { event: 'product_outbound_click', route: 'eagergo.com/privacy' };
  return null;
}

/** True when the browser signals that measurement should not happen. */
export function measurementOptedOut(nav = globalThis.navigator) {
  return nav?.doNotTrack === '1' || nav?.globalPrivacyControl === true;
}

/**
 * Sends one allowlisted event, or nothing when the visitor's browser opts
 * out. Never throws, never returns a promise a caller could wait on:
 * measurement is not part of the page's work.
 */
export function sendMeasurementEvent(payload, nav = globalThis.navigator) {
  try {
    if (!payload || measurementOptedOut(nav)) return;
    // A text body keeps the request CORS-safelisted, so no preflight has
    // to outrun the page closing behind the click; `mode: 'cors'` and
    // `credentials: 'omit'` are the two properties sendBeacon cannot
    // offer (see the header note) — the request carries no cookie and
    // the 204 response is not blocked or logged as an error.
    void fetch(EVENTS_URL, {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      keepalive: true,
      credentials: 'omit',
      mode: 'cors',
    }).catch(() => {});
  } catch {
    // Measurement must never surface an error to the page. Nothing to do.
  }
}
