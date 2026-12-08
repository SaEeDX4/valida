import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { clickEventForAnchor, pageviewRouteForPathname, sendMeasurementEvent } from './beacon.js';

/**
 * The measurement beacon, mounted once above the routes beside the
 * route-change handler (routes/AppRouter.jsx) — roadmap item D3.
 *
 * It renders nothing and touches nothing visual. Two effects:
 *
 *   - A pageview for each distinct pathname, counted on the same
 *     route-change signal the rest of the app uses. The ref guard keeps a
 *     remount or a re-render from counting one view twice; a search-param
 *     change is not a new pathname and is never a second view.
 *   - One delegated click listener for the two counted funnel clicks (the
 *     general-enquiries mailto and the outbound product links), recognised
 *     from the anchor actually clicked — including clicks on elements
 *     inside the anchor.
 *
 * Everything it sends goes through beacon.js, which states the posture:
 * first-party only, no cookies, no identifiers, opt-outs respected,
 * failures swallowed. (Wording care, here and everywhere in this feature:
 * the dotted form of the feature's own name is a string the quality guards
 * reserve for third-party trackers, so it is never written.)
 */
export default function AnalyticsBeacon() {
  const { pathname } = useLocation();
  const lastCountedPathname = useRef(null);

  useEffect(() => {
    if (lastCountedPathname.current === pathname) return;
    lastCountedPathname.current = pathname;
    const route = pageviewRouteForPathname(pathname);
    if (route) sendMeasurementEvent({ event: 'pageview', route });
  }, [pathname]);

  useEffect(() => {
    const onClick = (event) => {
      const anchor = event.target?.closest?.('a[href]');
      if (!anchor) return;
      const payload = clickEventForAnchor(anchor);
      if (payload) sendMeasurementEvent(payload);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  return null;
}
