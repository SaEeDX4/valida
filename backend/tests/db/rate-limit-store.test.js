import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import {
  createMongoRateLimitStore,
  createSharedRateLimitStore,
  RATE_LIMIT_COLLECTION,
} from '../../src/middleware/rateLimitStore.js';
import { requireTestDatabase, assertConnectedToTestDatabase } from './testDatabase.js';

/**
 * REAL-DATABASE SUITE — F-02.
 *
 * The offline suite (tests/rate-limit-store.test.js) proves the store's logic
 * against a double; this file proves the property the finding is about, which
 * only a real database can give: two store instances — two backend processes
 * in production — increment ONE counter, atomically, in MongoDB, and a window
 * that has ended is replaced rather than accumulated. Concurrency is
 * exercised directly: parallel increments from both instances must lose no
 * hit, including the race where both open the same fresh window together.
 */
const { uri: TEST_URI, databaseName: TEST_DATABASE } = requireTestDatabase();

const counters = () => mongoose.connection.collection(RATE_LIMIT_COLLECTION);

async function clearCounters() {
  assertConnectedToTestDatabase(mongoose.connection, TEST_DATABASE);
  await counters().deleteMany({});
}

function store(name, windowMs = 60_000) {
  const instance = createMongoRateLimitStore({ name, windowMs });
  instance.init({ windowMs });
  return instance;
}

beforeAll(async () => {
  await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 5000, autoIndex: false, autoCreate: false });
  assertConnectedToTestDatabase(mongoose.connection, TEST_DATABASE);
});

beforeEach(clearCounters);

afterAll(async () => {
  await clearCounters();
  await mongoose.disconnect();
});

describe('F-02 — shared rate-limit counters in MongoDB', () => {
  it('shares one counter across instances, in one prefixed document', async () => {
    const instanceA = store('general');
    const instanceB = store('general');

    expect((await instanceA.increment('203.0.113.7')).totalHits).toBe(1);
    expect((await instanceB.increment('203.0.113.7')).totalHits).toBe(2);
    expect((await instanceA.increment('203.0.113.7')).totalHits).toBe(3);

    const doc = await counters().findOne({ _id: 'general:203.0.113.7' });
    expect(doc.count).toBe(3);
    expect(doc.expiresAt).toBeInstanceOf(Date);
    expect(await counters().countDocuments({})).toBe(1);
  });

  it('loses no hit when two instances race, including opening the window', async () => {
    const instanceA = store('general');
    const instanceB = store('general');

    const results = await Promise.all([
      ...Array.from({ length: 10 }, () => instanceA.increment('198.51.100.23')),
      ...Array.from({ length: 10 }, () => instanceB.increment('198.51.100.23')),
    ]);
    const totals = results.map((r) => r.totalHits).sort((a, b) => a - b);
    expect(totals).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect((await counters().findOne({ _id: 'general:198.51.100.23' })).count).toBe(20);
  });

  it('replaces an expired window instead of accumulating into it', async () => {
    const short = store('general', 200);
    expect((await short.increment('192.0.2.9')).totalHits).toBe(1);
    expect((await short.increment('192.0.2.9')).totalHits).toBe(2);

    await new Promise((resolve) => setTimeout(resolve, 300));
    const fresh = await short.increment('192.0.2.9');
    expect(fresh.totalHits).toBe(1);
    expect(await counters().countDocuments({})).toBe(1);
  });

  it('keeps limiters in separate namespaces of the one collection', async () => {
    const general = store('general');
    const login = store('admin-login');

    await general.increment('203.0.113.5');
    await general.increment('203.0.113.5');
    expect((await login.increment('203.0.113.5')).totalHits).toBe(1);
    expect(await counters().countDocuments({})).toBe(2);
  });

  it('the production (shared) store counts in MongoDB when it is reachable', async () => {
    const shared = createSharedRateLimitStore({ name: 'general', windowMs: 60_000 });
    shared.init({ windowMs: 60_000 });

    expect((await shared.increment('203.0.113.21')).totalHits).toBe(1);
    expect((await shared.increment('203.0.113.21')).totalHits).toBe(2);
    expect((await counters().findOne({ _id: 'general:203.0.113.21' })).count).toBe(2);
  });
});
