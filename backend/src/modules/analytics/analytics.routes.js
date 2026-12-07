import express from 'express';
import { malformedRequest } from '../../errors/AppError.js';
import { validateAnalyticsPayload } from './analyticsEvents.js';
import { createAnalyticsCounter } from './analyticsCounters.js';

/**
 * POST /api/v1/events — the measurement beacon endpoint (roadmap item D3).
 *
 * The site's own bundle posts one allowlisted event here per page view or
 * funnel click (analyticsEvents.js states the whole contract). The endpoint
 * exists to count, in aggregate, and for nothing else:
 *
 *   - The body is read as TEXT under a few-hundred-byte cap on this route —
 *     the largest honest payload is under a hundred bytes. The beacon sends
 *     a CORS-safelisted text body so that `navigator.sendBeacon` delivers it
 *     as a simple request, with no preflight for a page unload to outrun;
 *     the text is then parsed as JSON here, and only here. (A JSON content
 *     type is accepted too — the API's own parser will already have read
 *     it, under the global body limit, and the allowlist still decides
 *     what is counted.)
 *   - A payload outside the allowlist is DROPPED: answered 204 like a
 *     counted one, so the response teaches a prober nothing about the
 *     rules, and stored nowhere. A body that is not JSON at all is the
 *     API's canonical malformed-request refusal, as on every other route.
 *   - Nothing about the SENDER is read or stored: no address, no user
 *     agent, no referrer, no cookie (none is set, either). The request
 *     logger and the rate limiter see this request as they see every
 *     request; the counter — the only thing written — cannot (see
 *     analyticsCounters.js).
 *   - The general rate limit applies, as it does to every public route
 *     (app.js step 7): the shared C3 store bounds beacon abuse per client,
 *     and a client that exhausts it gets the canonical 429. Counting is
 *     low-stakes by design — a determined abuser can inflate a day's
 *     counters within their rate budget, and the design accepts that
 *     rather than reaching for identifiers to stop it.
 *   - A counter that cannot count drops the hit and the endpoint still
 *     answers 204 (analyticsCounters.js): measurement never fails a page.
 *
 * There is deliberately no GET here: the counters are read through the
 * Admin surface only (analytics.admin.routes.js).
 */

/** The largest body the endpoint reads — the honest payload is ~90 bytes. */
const MAX_BODY_BYTES = '512b';

export function analyticsRouter({ counter = createAnalyticsCounter({}) } = {}) {
  const router = express.Router();

  router.post(
    '/',
    express.text({ type: ['text/plain', 'application/json'], limit: MAX_BODY_BYTES }),
    async (req, res, next) => {
      try {
        let value = req.body;
        if (typeof value === 'string') {
          try {
            value = JSON.parse(value);
          } catch {
            throw malformedRequest();
          }
        }
        const payload = validateAnalyticsPayload(value);
        if (payload) await counter.increment(payload);
        res.set('Cache-Control', 'no-store');
        res.status(204).end();
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
