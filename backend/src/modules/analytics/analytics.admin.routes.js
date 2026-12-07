import express from 'express';
import { z } from 'zod';
import { AppError, ERROR_CODES } from '../../errors/AppError.js';
import { successEnvelope } from '../../lib/envelope.js';
import { requirePermission } from '../admin/session.js';
import { ANALYTICS_EVENTS } from './analyticsEvents.js';
import { createAnalyticsCounter, analyticsDay, analyticsDayStart } from './analyticsCounters.js';

/**
 * GET /api/v1/admin/analytics — the counters' read path (roadmap item D3).
 *
 * Mounted inside the Admin surface (modules/admin/index.js), so it sits
 * behind the session, the trusted-origin check and CSRF like every Admin
 * route, and behind the `analytics:read` permission here — an owner-level
 * read, like the audit view, not a recruitment one. It returns ONLY what
 * the counters hold: daily aggregate counts by event and route, plus
 * per-event totals for the range. There is nothing more to return — no raw
 * events, no visitors, no sessions exist in the data (analyticsCounters.js).
 *
 * The range is bounded: at most a year plus a day per request, which keeps
 * a single response proportionate while the 25-month retention stays fully
 * reachable across two requests. With no parameters the range is the last
 * 30 days, today included.
 */

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
const MAX_RANGE_DAYS = 366;
const DEFAULT_RANGE_DAYS = 30;

const querySchema = z.object({
  from: z.string().regex(DAY_PATTERN).optional(),
  to: z.string().regex(DAY_PATTERN).optional(),
  event: z.enum(ANALYTICS_EVENTS).optional(),
});

const invalidRange = () =>
  new AppError({ status: 400, code: ERROR_CODES.VALIDATION_FAILED, message: 'The date range is not valid.' });

/** A 'YYYY-MM-DD' string that names a real calendar day, or null. */
function realDay(value) {
  if (!DAY_PATTERN.test(value)) return null;
  const start = analyticsDayStart(value);
  return analyticsDay(start) === value ? value : null;
}

function shiftDay(day, byDays) {
  return analyticsDay(new Date(analyticsDayStart(day).getTime() + byDays * DAY_MS));
}

export function analyticsAdminRouter({ counter = createAnalyticsCounter({}), clock = () => new Date() } = {}) {
  const router = express.Router();

  router.get('/', requirePermission('analytics:read'), async (req, res, next) => {
    try {
      const parsed = querySchema.safeParse(req.query);
      if (!parsed.success) throw invalidRange();
      const to = parsed.data.to === undefined ? analyticsDay(clock()) : realDay(parsed.data.to);
      const from =
        parsed.data.from === undefined
          ? to === null
            ? null
            : shiftDay(to, -(DEFAULT_RANGE_DAYS - 1))
          : realDay(parsed.data.from);
      if (from === null || to === null || from > to) throw invalidRange();
      const rangeDays = (analyticsDayStart(to).getTime() - analyticsDayStart(from).getTime()) / DAY_MS + 1;
      if (rangeDays > MAX_RANGE_DAYS) throw invalidRange();

      const items = await counter.read({ from, to, event: parsed.data.event });
      const totals = {};
      for (const item of items) totals[item.event] = (totals[item.event] ?? 0) + item.count;
      res.json(successEnvelope({ range: { from, to }, items, totals }, req.id));
    } catch (error) {
      next(error);
    }
  });

  return router;
}
