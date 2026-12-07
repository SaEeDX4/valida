import { describe, it, expect, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import {
  createMongoRateLimitStore,
  createSharedRateLimitStore,
  RATE_LIMIT_COLLECTION,
} from '../src/middleware/rateLimitStore.js';
import { generalRateLimit } from '../src/middleware/rateLimit.js';

/**
 * F-02 — the shared rate-limit store, proven offline against a faithful
 * in-memory double of the one driver surface the store uses
 * (findOneAndUpdate / findOne / deleteOne / deleteMany on the counters
 * collection). The same behaviours against a real MongoDB — where atomicity
 * is the database's, not the double's — are proven in
 * tests/db/rate-limit-store.test.js.
 *
 * The double implements the driver's semantics for exactly the filter and
 * update shapes the store issues: equality on _id, range comparisons on
 * expiresAt / count, $inc / $set updates, upsert (insert built from the
 * filter's equality fields plus the update), and a duplicate-key error for a
 * lost insert race.
 */
function createFakeCollection() {
  const documents = new Map();
  const state = { loseNextUpsertRace: false };

  const matches = (doc, filter) =>
    Object.entries(filter).every(([field, condition]) => {
      const value = doc[field];
      if (condition instanceof RegExp) return typeof value === 'string' && condition.test(value);
      if (condition && typeof condition === 'object' && !(condition instanceof Date)) {
        return Object.entries(condition).every(([operator, operand]) => {
          const left = value instanceof Date ? value.getTime() : value;
          const right = operand instanceof Date ? operand.getTime() : operand;
          if (operator === '$gt') return left > right;
          if (operator === '$lte') return left <= right;
          throw new Error(`fake collection: unsupported operator ${operator}`);
        });
      }
      return value === condition;
    });

  const applyUpdate = (doc, update) => {
    for (const [field, delta] of Object.entries(update.$inc ?? {})) doc[field] = (doc[field] ?? 0) + delta;
    for (const [field, value] of Object.entries(update.$set ?? {})) doc[field] = value;
    return doc;
  };

  return {
    documents,
    state,
    async findOneAndUpdate(filter, update, options = {}) {
      for (const doc of documents.values()) {
        if (matches(doc, filter)) return { ...applyUpdate(doc, update) };
      }
      if (!options.upsert) return null;
      if (state.loseNextUpsertRace) {
        state.loseNextUpsertRace = false;
        // A concurrent instance opened the window first: its document now
        // exists, and this insert loses with the driver's duplicate-key code.
        const winner = { _id: filter._id, count: 0, expiresAt: null };
        applyUpdate(winner, update);
        winner.count = 1;
        documents.set(winner._id, winner);
        const error = new Error('E11000 duplicate key error');
        error.code = 11000;
        throw error;
      }
      const inserted = { _id: filter._id };
      applyUpdate(inserted, update);
      documents.set(inserted._id, inserted);
      return inserted;
    },
    async findOne(filter) {
      for (const doc of documents.values()) if (matches(doc, filter)) return doc;
      return null;
    },
    async deleteOne(filter) {
      for (const doc of documents.values()) {
        if (matches(doc, filter)) {
          documents.delete(doc._id);
          return { deletedCount: 1 };
        }
      }
      return { deletedCount: 0 };
    },
    async deleteMany(filter) {
      let deletedCount = 0;
      for (const doc of [...documents.values()]) {
        if (matches(doc, filter)) {
          documents.delete(doc._id);
          deletedCount += 1;
        }
      }
      return { deletedCount };
    },
  };
}

const WINDOW_MS = 60_000;
const T0 = new Date('2026-12-06T12:00:00.000Z');

function mongoStore(collection, { name = 'general', clock = () => T0 } = {}) {
  const store = createMongoRateLimitStore({ name, windowMs: WINDOW_MS, collection: () => collection, clock });
  store.init({ windowMs: WINDOW_MS });
  return store;
}

describe('F-02 — MongoDB rate-limit store', () => {
  it('shares one counter across two store instances (two backend processes)', async () => {
    const collection = createFakeCollection();
    const instanceA = mongoStore(collection);
    const instanceB = mongoStore(collection);

    expect((await instanceA.increment('203.0.113.7')).totalHits).toBe(1);
    expect((await instanceB.increment('203.0.113.7')).totalHits).toBe(2);
    expect((await instanceA.increment('203.0.113.7')).totalHits).toBe(3);
    expect((await instanceB.get('203.0.113.7')).totalHits).toBe(3);
    // One document, under the limiter-prefixed id — not one per instance.
    expect([...collection.documents.keys()]).toEqual(['general:203.0.113.7']);
  });

  it('keeps the limiters in separate namespaces of the shared collection', async () => {
    const collection = createFakeCollection();
    const general = mongoStore(collection, { name: 'general' });
    const login = mongoStore(collection, { name: 'admin-login' });

    await general.increment('198.51.100.3');
    await general.increment('198.51.100.3');
    expect((await login.increment('198.51.100.3')).totalHits).toBe(1);
    expect([...collection.documents.keys()].sort()).toEqual(['admin-login:198.51.100.3', 'general:198.51.100.3']);
  });

  it('starts a fresh window once the stored one has expired', async () => {
    const collection = createFakeCollection();
    let now = T0;
    const store = mongoStore(collection, { clock: () => now });

    const first = await store.increment('192.0.2.9');
    expect(first.totalHits).toBe(1);
    expect(first.resetTime.getTime()).toBe(T0.getTime() + WINDOW_MS);

    now = new Date(T0.getTime() + WINDOW_MS + 1);
    const second = await store.increment('192.0.2.9');
    expect(second.totalHits).toBe(1);
    expect(second.resetTime.getTime()).toBe(now.getTime() + WINDOW_MS);
    // Still one document — the expired window was replaced, not accumulated.
    expect(collection.documents.size).toBe(1);
  });

  it('converges when a concurrent instance wins the race to open a window', async () => {
    const collection = createFakeCollection();
    collection.state.loseNextUpsertRace = true;
    const store = mongoStore(collection);

    const result = await store.increment('203.0.113.99');
    // The winner's hit plus this one — no hit lost, no error surfaced.
    expect(result.totalHits).toBe(2);
    expect(collection.documents.get('general:203.0.113.99').count).toBe(2);
  });

  it('decrements without going below zero, and resets by key and by limiter', async () => {
    const collection = createFakeCollection();
    const general = mongoStore(collection, { name: 'general' });
    const apply = mongoStore(collection, { name: 'apply' });

    await general.increment('203.0.113.5');
    await general.increment('203.0.113.5');
    await general.decrement('203.0.113.5');
    expect((await general.get('203.0.113.5')).totalHits).toBe(1);
    await general.decrement('203.0.113.5');
    await general.decrement('203.0.113.5');
    expect((await general.get('203.0.113.5')).totalHits).toBe(0);

    await apply.increment('203.0.113.5');
    await general.resetAll();
    expect(await general.get('203.0.113.5')).toBeUndefined();
    // resetAll is scoped to its own limiter's namespace.
    expect((await apply.get('203.0.113.5')).totalHits).toBe(1);
    await apply.resetKey('203.0.113.5');
    expect(await apply.get('203.0.113.5')).toBeUndefined();
  });
});

describe('F-02 — shared store failure mode (degrade, never deny, never disable)', () => {
  it('falls back to per-process counting when the collection cannot be reached', async () => {
    const logger = { error: vi.fn(), info: vi.fn() };
    const store = createSharedRateLimitStore({
      name: 'general',
      windowMs: WINDOW_MS,
      collection: () => {
        throw new Error('connect ECONNREFUSED');
      },
      logger,
    });
    store.init({ windowMs: WINDOW_MS });

    await expect(store.increment('203.0.113.8')).resolves.toMatchObject({ totalHits: 1 });
    await expect(store.increment('203.0.113.8')).resolves.toMatchObject({ totalHits: 2 });
    // The degradation is logged once, with a fixed event name.
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error.mock.calls[0][0]).toMatchObject({ event: 'rate_limit.store_degraded', limiter: 'general' });
  });

  it('degrades immediately, without driver buffering, while the database is not connected', async () => {
    // No collection injected: the production getter, against this process's
    // never-opened Mongoose connection. Without the readyState refusal the
    // driver would buffer the command for ~10 s before failing.
    const store = createSharedRateLimitStore({ name: 'general', windowMs: WINDOW_MS });
    store.init({ windowMs: WINDOW_MS });

    const startedAt = Date.now();
    await expect(store.increment('203.0.113.14')).resolves.toMatchObject({ totalHits: 1 });
    expect(Date.now() - startedAt).toBeLessThan(2_000);
  });

  it('degrades within the latency budget when the store accepts but never answers', async () => {
    const hangingCollection = { findOneAndUpdate: () => new Promise(() => {}) };
    const store = createSharedRateLimitStore({
      name: 'general',
      windowMs: WINDOW_MS,
      collection: () => hangingCollection,
    });
    store.init({ windowMs: WINDOW_MS });

    const startedAt = Date.now();
    await expect(store.increment('203.0.113.15')).resolves.toMatchObject({ totalHits: 1 });
    const elapsed = Date.now() - startedAt;
    expect(elapsed).toBeGreaterThanOrEqual(200); // the budget was actually spent waiting
    expect(elapsed).toBeLessThan(3_000); // — and actually bounded by it
  });

  it('returns to shared counting when the store recovers', async () => {
    const collection = createFakeCollection();
    let down = true;
    const logger = { error: vi.fn(), info: vi.fn() };
    const store = createSharedRateLimitStore({
      name: 'general',
      windowMs: WINDOW_MS,
      collection: () => {
        if (down) throw new Error('connect ECONNREFUSED');
        return collection;
      },
      clock: () => T0,
      logger,
    });
    store.init({ windowMs: WINDOW_MS });

    await expect(store.increment('203.0.113.11')).resolves.toMatchObject({ totalHits: 1 });
    expect(collection.documents.size).toBe(0); // counted in memory while down

    down = false;
    await expect(store.increment('203.0.113.11')).resolves.toMatchObject({ totalHits: 1 });
    expect(collection.documents.get('general:203.0.113.11')?.count).toBe(1);
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'rate_limit.store_recovered', limiter: 'general' }),
      expect.any(String),
    );
  });
});

describe('F-02 — two limiter instances share one budget over HTTP', () => {
  it('admits the configured maximum across both instances, then answers 429', async () => {
    const collection = createFakeCollection();
    const buildApp = () => {
      const app = express();
      app.use(generalRateLimit({ windowMs: WINDOW_MS, max: 3, store: createSharedRateLimitStore({ name: 'general', windowMs: WINDOW_MS, collection: () => collection, clock: () => T0 }) }));
      app.get('/probe', (_req, res) => res.json({ ok: true }));
      return app;
    };
    const instanceA = buildApp();
    const instanceB = buildApp();

    await request(instanceA).get('/probe').expect(200);
    await request(instanceA).get('/probe').expect(200);
    const third = await request(instanceB).get('/probe').expect(200);
    // The standard headers (draft-7 combined form) still describe the one
    // shared budget — the third hit across both instances leaves none.
    expect(third.headers.ratelimit).toContain('limit=3');
    expect(third.headers.ratelimit).toContain('remaining=0');
    const limited = await request(instanceB).get('/probe').expect(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');
    await request(instanceA).get('/probe').expect(429);
  });

  it('names the production collection', () => {
    expect(RATE_LIMIT_COLLECTION).toBe('rate_limit_counters');
  });
});
