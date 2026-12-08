import { describe, it, expect, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import {
  ANALYTICS_EVENTS,
  validateAnalyticsPayload,
  isPageviewRoute,
} from '../src/modules/analytics/analyticsEvents.js';
import {
  ANALYTICS_COLLECTION,
  ANALYTICS_RETENTION_MONTHS,
  createAnalyticsCounter,
  analyticsDay,
  analyticsExpiry,
} from '../src/modules/analytics/analyticsCounters.js';
import { analyticsRouter } from '../src/modules/analytics/analytics.routes.js';
import { analyticsAdminRouter } from '../src/modules/analytics/analytics.admin.routes.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { buildApp } from './helpers.js';

/**
 * D3 — privacy-respecting website measurement (Option B), offline suite.
 *
 * Three layers, mirroring how F-02's store is proven: the allowlist as a
 * pure contract, the counter against a faithful in-memory double of the one
 * driver surface it uses, and the two HTTP surfaces (the public beacon
 * endpoint through the REAL application, the Admin read with the surface's
 * own permission middleware). The counter's behaviour against a real
 * MongoDB — where atomicity is the database's, not the double's — is proven
 * in tests/db/analytics-counters.test.js.
 */

describe('D3 — the event allowlist', () => {
  it('names exactly the three events of the design', () => {
    expect(ANALYTICS_EVENTS).toEqual(['pageview', 'enquiry_mailto_click', 'product_outbound_click']);
  });

  it.each([
    [{ event: 'pageview', route: '/' }, true],
    [{ event: 'pageview', route: '/services' }, true],
    [{ event: 'pageview', route: '/services/cloud-security' }, true],
    [{ event: 'pageview', route: '/products/eagergo' }, true],
    [{ event: 'pageview', route: '/careers' }, true],
    [{ event: 'pageview', route: '/careers/security-engineer' }, true],
    [{ event: 'pageview', route: '/careers/security-engineer/apply' }, true],
    [{ event: 'pageview', route: '/how-we-build' }, true],
    [{ event: 'pageview', route: '/disclosure' }, true],
    [{ event: 'enquiry_mailto_click', route: '/contact' }, true],
    [{ event: 'product_outbound_click', route: 'eagergo.com' }, true],
    [{ event: 'product_outbound_click', route: 'eagergo.com/privacy' }, true],
  ])('accepts %j', (payload, _expected) => {
    expect(validateAnalyticsPayload(payload)).toEqual(payload);
  });

  it.each([
    ['an unknown event', { event: 'scroll_depth', route: '/' }],
    ['a pageview of the admin surface', { event: 'pageview', route: '/admin' }],
    ['a pageview of an unknown route', { event: 'pageview', route: '/wp-login.php' }],
    ['a pageview with a query string', { event: 'pageview', route: '/services?ref=newsletter' }],
    ['a pageview with a fragment', { event: 'pageview', route: '/contact#general-enquiries' }],
    ['an uppercase slug', { event: 'pageview', route: '/careers/Security-Engineer' }],
    ['a slug with unsafe characters', { event: 'pageview', route: '/careers/a_b' }],
    ['a trailing-slash route', { event: 'pageview', route: '/services/' }],
    ['the mailto event on any other page', { event: 'enquiry_mailto_click', route: '/careers' }],
    ['the outbound event with a full URL', { event: 'product_outbound_click', route: 'https://eagergo.com' }],
    ['the outbound event to another host', { event: 'product_outbound_click', route: 'example.com' }],
    ['an extra field', { event: 'pageview', route: '/', visitor: 'abc' }],
    ['a missing field', { event: 'pageview' }],
    ['a non-string route', { event: 'pageview', route: 42 }],
    ['an over-long route', { event: 'pageview', route: `/careers/${'a'.repeat(200)}` }],
    ['an array', [{ event: 'pageview', route: '/' }]],
    ['null', null],
    ['a string', 'pageview'],
    ['undefined', undefined],
  ])('drops %s', (_name, payload) => {
    expect(validateAnalyticsPayload(payload)).toBeNull();
  });

  it('keeps isPageviewRoute consistent with the payload contract', () => {
    expect(isPageviewRoute('/')).toBe(true);
    expect(isPageviewRoute('/admin')).toBe(false);
    expect(isPageviewRoute('')).toBe(false);
    expect(isPageviewRoute(null)).toBe(false);
  });
});

/**
 * A faithful double of the counter's driver surface: findOneAndUpdate with
 * $inc / $setOnInsert / upsert (and a duplicate-key error for a lost insert
 * race), and find with the day-range filter, sort and toArray the read path
 * issues.
 */
function createFakeCollection() {
  const documents = new Map();
  const state = { loseNextUpsertRace: false };

  const applyUpdate = (doc, update, { inserting }) => {
    for (const [field, delta] of Object.entries(update.$inc ?? {})) doc[field] = (doc[field] ?? 0) + delta;
    if (inserting) for (const [field, value] of Object.entries(update.$setOnInsert ?? {})) doc[field] = value;
    return doc;
  };

  return {
    documents,
    state,
    async findOneAndUpdate(filter, update, options = {}) {
      const existing = documents.get(filter._id);
      if (existing) return { ...applyUpdate(existing, update, { inserting: false }) };
      if (!options.upsert) return null;
      if (state.loseNextUpsertRace) {
        state.loseNextUpsertRace = false;
        // A concurrent instance created the document first; this insert
        // loses with the driver's duplicate-key code, and the winner's
        // document holds the winner's hit.
        const winner = { _id: filter._id };
        applyUpdate(winner, update, { inserting: true });
        documents.set(winner._id, winner);
        const error = new Error('E11000 duplicate key error');
        error.code = 11000;
        throw error;
      }
      const inserted = { _id: filter._id };
      applyUpdate(inserted, update, { inserting: true });
      documents.set(inserted._id, inserted);
      return inserted;
    },
    find(filter) {
      const matched = [...documents.values()].filter((doc) => {
        if (filter.day?.$gte && doc.day < filter.day.$gte) return false;
        if (filter.day?.$lte && doc.day > filter.day.$lte) return false;
        if (filter.event && doc.event !== filter.event) return false;
        return true;
      });
      return {
        sort() {
          matched.sort((a, b) => `${a.day}|${a.event}|${a.route}`.localeCompare(`${b.day}|${b.event}|${b.route}`));
          return this;
        },
        async toArray() {
          return matched;
        },
      };
    },
  };
}

const NOW = new Date('2026-12-07T15:04:05.000Z');

describe('D3 — the aggregate counter', () => {
  it('names the production collection and the retention the decision set', () => {
    expect(ANALYTICS_COLLECTION).toBe('analytics_counters');
    expect(ANALYTICS_RETENTION_MONTHS).toBe(25);
    expect(analyticsDay(NOW)).toBe('2026-12-07');
    // A day's counters expire exactly 25 calendar months after the day.
    expect(analyticsExpiry('2026-12-07').toISOString()).toBe('2029-01-07T00:00:00.000Z');
  });

  it('aggregates at write: one document per day, event and route, nothing else stored', async () => {
    const collection = createFakeCollection();
    const counter = createAnalyticsCounter({ collection: () => collection, clock: () => NOW });

    await expect(counter.increment({ event: 'pageview', route: '/services' })).resolves.toBe(true);
    await expect(counter.increment({ event: 'pageview', route: '/services' })).resolves.toBe(true);
    await expect(counter.increment({ event: 'pageview', route: '/contact' })).resolves.toBe(true);

    expect(collection.documents.size).toBe(2);
    const doc = collection.documents.get('2026-12-07|pageview|/services');
    expect(doc.count).toBe(2);
    // The stored shape is exactly the aggregate — no timestamp finer than
    // the day, no sender field of any kind.
    expect(Object.keys(doc).sort()).toEqual(['_id', 'count', 'day', 'dayDate', 'event', 'expiresAt', 'route']);
    expect(doc.dayDate.toISOString()).toBe('2026-12-07T00:00:00.000Z');
    expect(doc.expiresAt.toISOString()).toBe('2029-01-07T00:00:00.000Z');
  });

  it('converges when a concurrent instance wins the race to create a counter', async () => {
    const collection = createFakeCollection();
    collection.state.loseNextUpsertRace = true;
    const counter = createAnalyticsCounter({ collection: () => collection, clock: () => NOW });

    await expect(counter.increment({ event: 'pageview', route: '/' })).resolves.toBe(true);
    // The winner's hit plus this one — no hit lost, no error surfaced.
    expect(collection.documents.get('2026-12-07|pageview|/').count).toBe(2);
  });

  it('drops the hit quietly when the store cannot be reached, and logs the outage once', async () => {
    const logger = { error: vi.fn(), info: vi.fn() };
    let down = true;
    const collection = createFakeCollection();
    const counter = createAnalyticsCounter({
      collection: () => {
        if (down) throw new Error('connect ECONNREFUSED');
        return collection;
      },
      clock: () => NOW,
      logger,
    });

    await expect(counter.increment({ event: 'pageview', route: '/' })).resolves.toBe(false);
    await expect(counter.increment({ event: 'pageview', route: '/' })).resolves.toBe(false);
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error.mock.calls[0][0]).toMatchObject({ event: 'analytics.counter_unavailable' });
    expect(collection.documents.size).toBe(0);

    down = false;
    await expect(counter.increment({ event: 'pageview', route: '/' })).resolves.toBe(true);
    expect(collection.documents.get('2026-12-07|pageview|/').count).toBe(1);
    expect(logger.info).toHaveBeenCalledWith(expect.objectContaining({ event: 'analytics.counter_recovered' }), expect.any(String));
  });

  it('reads a day range back as aggregates, oldest first, with an event filter', async () => {
    const collection = createFakeCollection();
    let now = new Date('2026-12-06T10:00:00.000Z');
    const counter = createAnalyticsCounter({ collection: () => collection, clock: () => now });
    await counter.increment({ event: 'pageview', route: '/' });
    now = NOW;
    await counter.increment({ event: 'pageview', route: '/' });
    await counter.increment({ event: 'enquiry_mailto_click', route: '/contact' });

    await expect(counter.read({ from: '2026-12-06', to: '2026-12-07' })).resolves.toEqual([
      { day: '2026-12-06', event: 'pageview', route: '/', count: 1 },
      { day: '2026-12-07', event: 'enquiry_mailto_click', route: '/contact', count: 1 },
      { day: '2026-12-07', event: 'pageview', route: '/', count: 1 },
    ]);
    await expect(counter.read({ from: '2026-12-06', to: '2026-12-07', event: 'pageview' })).resolves.toEqual([
      { day: '2026-12-06', event: 'pageview', route: '/', count: 1 },
      { day: '2026-12-07', event: 'pageview', route: '/', count: 1 },
    ]);
    await expect(counter.read({ from: '2026-12-01', to: '2026-12-05' })).resolves.toEqual([]);
  });
});

describe('D3 — the beacon endpoint, through the real application', () => {
  const recordingCounter = () => {
    const hits = [];
    return { hits, increment: async (payload) => (hits.push(payload), true), read: async () => [] };
  };

  it('counts an allowlisted text payload and answers 204 without a cookie', async () => {
    const counter = recordingCounter();
    const app = buildApp({ analyticsCounter: counter });
    const response = await request(app)
      .post('/api/v1/events')
      .set('Content-Type', 'text/plain')
      .send('{"event":"pageview","route":"/services"}')
      .expect(204);
    expect(counter.hits).toEqual([{ event: 'pageview', route: '/services' }]);
    expect(response.headers['set-cookie']).toBeUndefined();
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('grants the allowed site origin on the response — the CORS-mode beacon fetch reads its 204 from it', async () => {
    const counter = recordingCounter();
    const app = buildApp({ analyticsCounter: counter });
    const response = await request(app)
      .post('/api/v1/events')
      .set('Origin', 'http://localhost:5173')
      .set('Content-Type', 'text/plain')
      .send('{"event":"pageview","route":"/"}')
      .expect(204);
    // The beacon's transport is a CORS-mode fetch (beacon.js): without this
    // grant the browser would block the response and log a console error on
    // every page view. No credentialed grant is made or needed.
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(response.headers['access-control-allow-credentials']).toBeUndefined();
    expect(counter.hits).toEqual([{ event: 'pageview', route: '/' }]);
  });

  it('counts an allowlisted JSON payload the same way', async () => {
    const counter = recordingCounter();
    const app = buildApp({ analyticsCounter: counter });
    await request(app).post('/api/v1/events').send({ event: 'product_outbound_click', route: 'eagergo.com/privacy' }).expect(204);
    expect(counter.hits).toEqual([{ event: 'product_outbound_click', route: 'eagergo.com/privacy' }]);
  });

  it('drops an out-of-allowlist payload silently — same 204, nothing counted', async () => {
    const counter = recordingCounter();
    const app = buildApp({ analyticsCounter: counter });
    await request(app)
      .post('/api/v1/events')
      .set('Content-Type', 'text/plain')
      .send('{"event":"pageview","route":"/admin","visitor":"must-not-be-stored"}')
      .expect(204);
    expect(counter.hits).toEqual([]);
  });

  it('refuses a body that is not JSON with the canonical malformed-request error', async () => {
    const counter = recordingCounter();
    const app = buildApp({ analyticsCounter: counter });
    const response = await request(app).post('/api/v1/events').set('Content-Type', 'text/plain').send('not json').expect(400);
    expect(response.body.error.code).toBe('MALFORMED_REQUEST');
    expect(counter.hits).toEqual([]);
  });

  it('refuses a body past the beacon size cap with 413', async () => {
    const counter = recordingCounter();
    const app = buildApp({ analyticsCounter: counter });
    await request(app)
      .post('/api/v1/events')
      .set('Content-Type', 'text/plain')
      .send(`{"event":"pageview","route":"/${'x'.repeat(600)}"}`)
      .expect(413);
    expect(counter.hits).toEqual([]);
  });

  it('has no read surface: GET on the endpoint is the canonical API 404', async () => {
    const app = buildApp({ analyticsCounter: recordingCounter() });
    const response = await request(app).get('/api/v1/events').expect(404);
    expect(response.body.error.code).toBe('API_ROUTE_NOT_FOUND');
  });

  it('still answers 204 when the counter drops the hit (database down)', async () => {
    const dropping = { increment: async () => false, read: async () => [] };
    const app = buildApp({ analyticsCounter: dropping });
    await request(app).post('/api/v1/events').send({ event: 'pageview', route: '/' }).expect(204);
  });
});

describe('D3 — the Admin read path', () => {
  const items = [
    { day: '2026-12-06', event: 'pageview', route: '/', count: 3 },
    { day: '2026-12-07', event: 'pageview', route: '/', count: 5 },
    { day: '2026-12-07', event: 'enquiry_mailto_click', route: '/contact', count: 2 },
  ];
  const counter = {
    read: async ({ from, to, event }) =>
      items.filter((item) => item.day >= from && item.day <= to && (!event || item.event === event)),
  };

  function adminApp({ permissions = ['analytics:read'] } = {}) {
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      req.id = 'test-request';
      req.admin = { id: 'admin-1', permissions: new Set(permissions) };
      next();
    });
    app.use('/admin/analytics', analyticsAdminRouter({ counter, clock: () => NOW }));
    app.use(errorHandler({ error: () => {}, info: () => {}, warn: () => {} }));
    return app;
  }

  it('returns the range, the aggregate items and per-event totals', async () => {
    const response = await request(adminApp())
      .get('/admin/analytics?from=2026-12-06&to=2026-12-07')
      .expect(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.range).toEqual({ from: '2026-12-06', to: '2026-12-07' });
    expect(response.body.data.items).toEqual(items);
    expect(response.body.data.totals).toEqual({ pageview: 8, enquiry_mailto_click: 2 });
  });

  it('defaults to the last 30 days, today included, and honours the event filter', async () => {
    const response = await request(adminApp()).get('/admin/analytics?event=pageview').expect(200);
    expect(response.body.data.range).toEqual({ from: '2026-11-08', to: '2026-12-07' });
    expect(response.body.data.totals).toEqual({ pageview: 8 });
  });

  it('denies an Admin without analytics:read', async () => {
    const response = await request(adminApp({ permissions: ['jobs:read'] })).get('/admin/analytics').expect(403);
    expect(response.body.error.code).toBe('AUTHORIZATION_DENIED');
  });

  it.each([
    ['a reversed range', '?from=2026-12-07&to=2026-12-06'],
    ['a day that does not exist', '?from=2026-02-30'],
    ['a malformed day', '?from=07-12-2026'],
    ['a range past the cap', '?from=2025-01-01&to=2026-12-07'],
    ['an unknown event', '?event=scroll_depth'],
  ])('refuses %s with 400', async (_name, query) => {
    const response = await request(adminApp()).get(`/admin/analytics${query}`).expect(400);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
  });
});
