import { afterEach, describe, expect, it, vi } from 'vitest';
import { clickEventForAnchor, measurementOptedOut, pageviewRouteForPathname, sendMeasurementEvent } from './beacon.js';

/**
 * D3 — the measurement beacon's pure contract.
 *
 * What is proven here: the route resolution matches the server's allowlist
 * (the same table is asserted on the backend), the counted clicks are
 * exactly the two funnel clicks, the opt-out signals silence everything,
 * and the transport is fire-and-forget — a keepalive CORS fetch with no
 * credentials (never sendBeacon: it cannot omit them), failures swallowed.
 * The component's wiring to the
 * router is proven in AnalyticsBeacon.test.jsx.
 */

describe('pageviewRouteForPathname', () => {
  it.each([
    '/',
    '/about',
    '/services',
    '/services/cloud-security',
    '/products',
    '/products/eagergo',
    '/careers',
    '/careers/security-engineer',
    '/careers/security-engineer/apply',
    '/contact',
    '/privacy',
    '/legal',
    '/how-we-build',
    '/disclosure',
  ])('counts %s as itself', (pathname) => {
    expect(pageviewRouteForPathname(pathname)).toBe(pathname);
  });

  it.each([
    ['the Admin surface', '/admin'],
    ['an Admin sub-route', '/admin/login'],
    ['an unknown path', '/wp-login.php'],
    ['an uppercase slug', '/careers/Security-Engineer'],
    ['a trailing slash', '/services/'],
    ['a slug with unsafe characters', '/careers/a_b'],
    ['an empty string', ''],
    ['a non-string', null],
  ])('does not count %s', (_name, pathname) => {
    expect(pageviewRouteForPathname(pathname)).toBeNull();
  });
});

describe('clickEventForAnchor', () => {
  const anchor = (href) => ({ getAttribute: (name) => (name === 'href' ? href : null) });

  it('counts the general-enquiries mailto as the enquiry step, on /contact', () => {
    expect(clickEventForAnchor(anchor('mailto:info@cybervalida.com'))).toEqual({
      event: 'enquiry_mailto_click',
      route: '/contact',
    });
  });

  it('does not count the recruitment mailto — it is not the enquiry step', () => {
    expect(clickEventForAnchor(anchor('mailto:careers@cybervalida.com'))).toBeNull();
  });

  it.each([
    ['https://eagergo.com', 'eagergo.com'],
    ['https://eagergo.com/', 'eagergo.com'],
    ['https://eagergo.com/privacy', 'eagergo.com/privacy'],
  ])('counts the outbound product click %s by its target', (href, route) => {
    expect(clickEventForAnchor(anchor(href))).toEqual({ event: 'product_outbound_click', route });
  });

  it.each([
    ['another path on the product host', 'https://eagergo.com/pricing'],
    ['another host', 'https://example.com'],
    ['the product host over plain http', 'http://eagergo.com'],
    ['an internal route', '/services'],
    ['a missing href', null],
  ])('does not count %s', (_name, href) => {
    expect(clickEventForAnchor(anchor(href))).toBeNull();
  });
});

describe('measurementOptedOut', () => {
  it('honours Do Not Track and Global Privacy Control, and nothing else', () => {
    expect(measurementOptedOut({ doNotTrack: '1' })).toBe(true);
    expect(measurementOptedOut({ globalPrivacyControl: true })).toBe(true);
    expect(measurementOptedOut({ doNotTrack: '0', globalPrivacyControl: false })).toBe(false);
    expect(measurementOptedOut({})).toBe(false);
    expect(measurementOptedOut(undefined)).toBe(false);
  });
});

describe('sendMeasurementEvent', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends exactly the two allowlisted fields, as text, via a keepalive CORS fetch with no credentials', () => {
    const fetchMock = vi.fn(() => Promise.resolve({}));
    vi.stubGlobal('fetch', fetchMock);
    sendMeasurementEvent({ event: 'pageview', route: '/services' }, {});
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/events$/);
    expect(init.method).toBe('POST');
    expect(init.keepalive).toBe(true);
    expect(init.credentials).toBe('omit');
    expect(init.mode).toBe('cors');
    expect(init.headers['Content-Type']).toContain('text/plain');
    expect(JSON.parse(init.body)).toEqual({ event: 'pageview', route: '/services' });
  });

  it('never uses sendBeacon, even when the browser offers it — it cannot omit credentials', () => {
    const sendBeacon = vi.fn(() => true);
    const fetchMock = vi.fn(() => Promise.resolve({}));
    vi.stubGlobal('fetch', fetchMock);
    sendMeasurementEvent({ event: 'pageview', route: '/' }, { sendBeacon });
    expect(sendBeacon).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sends nothing when the browser opts out', () => {
    const fetchMock = vi.fn(() => Promise.resolve({}));
    vi.stubGlobal('fetch', fetchMock);
    sendMeasurementEvent({ event: 'pageview', route: '/' }, { doNotTrack: '1' });
    sendMeasurementEvent({ event: 'pageview', route: '/' }, { globalPrivacyControl: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('swallows a throwing or rejecting transport — measurement never breaks the page', async () => {
    const throwing = vi.fn(() => {
      throw new Error('blocked');
    });
    vi.stubGlobal('fetch', throwing);
    expect(() => sendMeasurementEvent({ event: 'pageview', route: '/' }, {})).not.toThrow();
    const rejecting = vi.fn(() => Promise.reject(new Error('offline')));
    vi.stubGlobal('fetch', rejecting);
    sendMeasurementEvent({ event: 'pageview', route: '/' }, {});
    await Promise.resolve();
    expect(rejecting).toHaveBeenCalledTimes(1);
  });

  it('sends nothing for an empty payload', () => {
    const fetchMock = vi.fn(() => Promise.resolve({}));
    vi.stubGlobal('fetch', fetchMock);
    sendMeasurementEvent(null, {});
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
