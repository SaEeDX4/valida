import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import {
  ANALYTICS_COLLECTION,
  createAnalyticsCounter,
} from '../../src/modules/analytics/analyticsCounters.js';
import { requireTestDatabase, assertConnectedToTestDatabase } from './testDatabase.js';

/**
 * REAL-DATABASE SUITE — D3.
 *
 * The offline suite (tests/analytics.test.js) proves the counter's logic
 * against a double; this file proves the property the design rests on,
 * which only a real database can give: hits from two counter instances —
 * two backend processes in production — land in ONE aggregate document,
 * atomically, including the race where both create the day's counter
 * together, and no hit is lost. It also proves the stored document is the
 * aggregate and nothing more: the privacy property is a property of what
 * is written, so it is asserted on the real stored shape.
 */
const { uri: TEST_URI, databaseName: TEST_DATABASE } = requireTestDatabase();

const counters = () => mongoose.connection.collection(ANALYTICS_COLLECTION);

async function clearCounters() {
  assertConnectedToTestDatabase(mongoose.connection, TEST_DATABASE);
  await counters().deleteMany({});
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

describe('D3 — aggregate website counters in MongoDB', () => {
  it('aggregates hits from two instances into one document per day, event and route', async () => {
    const instanceA = createAnalyticsCounter({});
    const instanceB = createAnalyticsCounter({});

    await instanceA.increment({ event: 'pageview', route: '/services' });
    await instanceB.increment({ event: 'pageview', route: '/services' });
    await instanceA.increment({ event: 'pageview', route: '/services' });
    await instanceB.increment({ event: 'enquiry_mailto_click', route: '/contact' });

    expect(await counters().countDocuments({})).toBe(2);
    const today = new Date().toISOString().slice(0, 10);
    const pageviews = await counters().findOne({ _id: `${today}|pageview|/services` });
    expect(pageviews.count).toBe(3);
    expect(pageviews.day).toBe(today);
    expect(pageviews.dayDate.toISOString()).toBe(`${today}T00:00:00.000Z`);
    // The expiry is the day plus 25 calendar months — the retention the
    // D3 decision set, enforced by the TTL index declared in db/indexes.js.
    const expectedExpiry = new Date(`${today}T00:00:00.000Z`);
    expectedExpiry.setUTCMonth(expectedExpiry.getUTCMonth() + 25);
    expect(pageviews.expiresAt.toISOString()).toBe(expectedExpiry.toISOString());
    // The stored document is exactly the aggregate: no sender field, no
    // timestamp finer than the day, nothing traceable to a visitor.
    expect(Object.keys(pageviews).sort()).toEqual(['_id', 'count', 'day', 'dayDate', 'event', 'expiresAt', 'route']);
  });

  it('loses no hit when two instances race, including creating the counter', async () => {
    const instanceA = createAnalyticsCounter({});
    const instanceB = createAnalyticsCounter({});

    const results = await Promise.all([
      ...Array.from({ length: 10 }, () => instanceA.increment({ event: 'pageview', route: '/' })),
      ...Array.from({ length: 10 }, () => instanceB.increment({ event: 'pageview', route: '/' })),
    ]);
    expect(results).toEqual(Array.from({ length: 20 }, () => true));
    const today = new Date().toISOString().slice(0, 10);
    expect((await counters().findOne({ _id: `${today}|pageview|/` })).count).toBe(20);
    expect(await counters().countDocuments({})).toBe(1);
  });

  it('reads a range back across days, with the event filter', async () => {
    const dayOne = createAnalyticsCounter({ clock: () => new Date('2026-12-05T09:00:00.000Z') });
    const dayTwo = createAnalyticsCounter({ clock: () => new Date('2026-12-06T09:00:00.000Z') });
    await dayOne.increment({ event: 'pageview', route: '/' });
    await dayTwo.increment({ event: 'pageview', route: '/' });
    await dayTwo.increment({ event: 'product_outbound_click', route: 'eagergo.com' });

    const reader = createAnalyticsCounter({});
    await expect(reader.read({ from: '2026-12-05', to: '2026-12-06' })).resolves.toEqual([
      { day: '2026-12-05', event: 'pageview', route: '/', count: 1 },
      { day: '2026-12-06', event: 'pageview', route: '/', count: 1 },
      { day: '2026-12-06', event: 'product_outbound_click', route: 'eagergo.com', count: 1 },
    ]);
    await expect(reader.read({ from: '2026-12-05', to: '2026-12-06', event: 'pageview' })).resolves.toHaveLength(2);
  });
});
