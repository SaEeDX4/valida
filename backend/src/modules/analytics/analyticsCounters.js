import mongoose from 'mongoose';
import { safeErrorSummary } from '../../lib/safeError.js';

/**
 * Aggregate website counters — roadmap item D3 (Option B).
 *
 * The storage half of the first-party measurement design, built on the
 * pattern the F-02 remediation established for `rate_limit_counters`
 * (middleware/rateLimitStore.js): the existing Mongoose connection, one
 * collection, atomic updates, indexes declared in db/indexes.js and never
 * created by this code, and a scoped grant on the existing
 * `valida_api_runtime` role (ops/backup/mongoRoles.js).
 *
 * THE DATA MODEL is the privacy property. One document per day, event and
 * route:
 *
 *   { _id: '<day>|<event>|<route>', day: 'YYYY-MM-DD', event, route,
 *     count: <hits that day>, dayDate: <the day, UTC midnight>,
 *     expiresAt: <the day + 25 months> }
 *
 * A hit is counted by a single atomic findOneAndUpdate that increments the
 * day's document or creates it — aggregate AT WRITE. No raw event is ever
 * stored: there is no event log to breach, subpoena or misuse, because a
 * day's counters are all that ever exists. Nothing in the document names or
 * can be traced to a visitor: the payload the endpoint accepts has no field
 * for an address, a user agent, a referrer or an identifier
 * (analyticsEvents.js), and this module adds none of its own — not even a
 * timestamp finer than the day.
 *
 * RETENTION is 25 months, the figure the D3 paper recommended and the owner
 * set: each document carries its own `expiresAt` (its day plus 25 calendar
 * months) and the TTL index declared in db/indexes.js reaps it. The read
 * path filters by day, so correctness never depends on the TTL monitor's
 * timing.
 *
 * FAILURE MODE — a counter that cannot count drops the hit, quietly. The
 * beacon contract is fire-and-forget: a measurement outage must never
 * surface to a visitor or turn a page view into a failed request, so
 * `increment` answers whether the hit was recorded and the endpoint answers
 * 204 either way. The failure is logged once per outage (and the recovery
 * once) with a value-free error summary, exactly as the shared rate-limit
 * store reports its degradation. The production collection getter refuses
 * immediately while the connection is down — the readyState signal
 * db/mongoose.js uses — rather than letting the driver buffer the command
 * behind a page view.
 */

export const ANALYTICS_COLLECTION = 'analytics_counters';

/** How long a day's counters are kept, in calendar months (D3 decision). */
export const ANALYTICS_RETENTION_MONTHS = 25;

/** How many times one increment re-tries around a concurrent first hit. */
const MAX_INCREMENT_ATTEMPTS = 3;

function productionCollection() {
  if (mongoose.connection.readyState !== 1) {
    throw new Error('analytics counter: database connection is not open');
  }
  return mongoose.connection.collection(ANALYTICS_COLLECTION);
}

function isDuplicateKeyError(error) {
  return error != null && error.code === 11000;
}

/** The counter's day for an instant: its UTC calendar day, 'YYYY-MM-DD'. */
export function analyticsDay(instant) {
  return instant.toISOString().slice(0, 10);
}

/** The instant a day begins (UTC midnight), for a 'YYYY-MM-DD' day. */
export function analyticsDayStart(day) {
  return new Date(`${day}T00:00:00.000Z`);
}

/** When a day's counters expire: the day plus the retention, in months. */
export function analyticsExpiry(day) {
  const expiry = analyticsDayStart(day);
  expiry.setUTCMonth(expiry.getUTCMonth() + ANALYTICS_RETENTION_MONTHS);
  return expiry;
}

export function createAnalyticsCounter({
  collection = productionCollection,
  clock = () => new Date(),
  logger,
} = {}) {
  let degraded = false;

  /**
   * Atomically records one hit. Resolves true when the hit was counted,
   * false when it was dropped because the store could not be reached —
   * dropping is the designed failure mode, never an exception (see header).
   */
  async function increment({ event, route }) {
    const day = analyticsDay(clock());
    const id = `${day}|${event}|${route}`;
    try {
      for (let attempt = 1; attempt <= MAX_INCREMENT_ATTEMPTS; attempt += 1) {
        try {
          await collection().findOneAndUpdate(
            { _id: id },
            {
              $inc: { count: 1 },
              $setOnInsert: { day, event, route, dayDate: analyticsDayStart(day), expiresAt: analyticsExpiry(day) },
            },
            { upsert: true },
          );
          break;
        } catch (error) {
          // Two instances recording a counter's first hit together: one
          // insert wins, the other retries as a plain increment of the
          // winner's document. No hit is lost between instances.
          if (!isDuplicateKeyError(error) || attempt === MAX_INCREMENT_ATTEMPTS) throw error;
        }
      }
      if (degraded) {
        degraded = false;
        logger?.info?.({ event: 'analytics.counter_recovered' }, 'analytics counter recovered; counting resumed');
      }
      return true;
    } catch (error) {
      if (!degraded) {
        degraded = true;
        logger?.error?.(
          { event: 'analytics.counter_unavailable', err: safeErrorSummary(error) },
          'analytics counter unavailable; hits are being dropped until it recovers',
        );
      }
      return false;
    }
  }

  /**
   * Reads a day range of counters, optionally for one event, oldest day
   * first. Returns only the aggregate fields — the documents hold nothing
   * else to return.
   */
  async function read({ from, to, event }) {
    const filter = { day: { $gte: from, $lte: to } };
    if (event) filter.event = event;
    const documents = await collection().find(filter).sort({ day: 1, event: 1, route: 1 }).toArray();
    return documents.map((doc) => ({ day: doc.day, event: doc.event, route: doc.route, count: doc.count }));
  }

  return { increment, read };
}
