import mongoose from 'mongoose';
import { MemoryStore } from 'express-rate-limit';
import { safeErrorSummary } from '../lib/safeError.js';

/**
 * Shared rate-limit counters — remediation of security-review finding F-02.
 *
 * Until now every limiter counted in process memory (express-rate-limit's
 * default store), which the old comment in rateLimit.js stated plainly: with
 * several backend instances each instance counts separately, and every
 * restart or deploy silently resets every budget — a brute-force window that
 * reopens exactly when the service is being changed. The account-level Admin
 * lockout was always database-backed, which is why F-02 was Low; the IP
 * limiters now get the same property.
 *
 * THE STORE: one MongoDB collection, `rate_limit_counters`, on the existing
 * Mongoose connection — the same database the sessions already live in
 * (connect-mongo), so no new service, no new credential and no new production
 * variable is introduced. One document per (limiter, key):
 *
 *   { _id: '<limiter>:<key>', count: <hits in window>, expiresAt: <window end> }
 *
 * The limiter name is part of the id, so the general, Apply and Admin-login
 * budgets can never collide in the shared collection the way they never
 * collided in separate process memories. A TTL index on `expiresAt`
 * (db/indexes.js — declared there, never created by this code, so the runtime
 * database user needs no index privilege; cf. the session store) reaps dead
 * windows. Correctness does not depend on the TTL monitor's timing: a
 * document whose window has ended is treated as a fresh window by the atomic
 * update itself.
 *
 * THE UPDATE is a single atomic findOneAndUpdate per hit — increment the live
 * window if there is one, otherwise start a new window with an upsert whose
 * filter only matches an expired (or absent) document. Two instances racing
 * to open the same window therefore converge: one wins the insert, the other
 * gets a duplicate-key error and retries as a plain increment. No
 * read-modify-write, so no hit is lost between instances.
 *
 * FAILURE MODE — degrade, never deny, never disable. If the shared store
 * cannot be reached, the limiter falls back to a per-process MemoryStore:
 * today's behaviour, kept as the degraded mode rather than the only mode.
 * The alternatives were worse. Failing closed (refusing requests while the
 * store is down) would let a database incident take the public site and the
 * Admin sign-in down with it — and Admin sign-in cannot succeed without the
 * database anyway, so nothing is protected by refusing it earlier. Failing
 * open (no counting at all) would drop brute-force resistance entirely
 * during exactly the incidents an attacker can induce or wait for. The
 * fallback keeps every configured limit in force per process, logs the
 * degradation once (and the recovery once) with a value-free error summary,
 * and returns to shared counting as soon as the store answers again. While
 * degraded, counts held in the two stores are separate, so a window that
 * straddles an outage can admit up to the per-process limit plus the shared
 * count — bounded, brief, and strictly stronger than the pre-F-02 state,
 * where counts were ALWAYS separate.
 *
 * Two mechanisms keep the degradation FAST, because a limiter that waits on
 * a dead store is its own outage: the default collection getter refuses
 * immediately while the Mongoose connection is not connected (readyState,
 * the same signal db/mongoose.js uses) instead of letting the driver buffer
 * the command, and the wrapper bounds every store operation at
 * STORE_OPERATION_TIMEOUT_MS, so a database that accepts a connection but
 * never answers (server selection against a lost cluster) degrades the same
 * way. An operation abandoned by the timeout keeps its handlers attached —
 * nothing rejects unhandled — and its late result is discarded; the hit was
 * already counted by the fallback.
 */

export const RATE_LIMIT_COLLECTION = 'rate_limit_counters';

/** How many times one increment re-tries around a concurrent window opening. */
const MAX_INCREMENT_ATTEMPTS = 3;

/**
 * The most a limiter will ever wait for the shared store before counting in
 * memory instead. Rate limiting sits on every request; its budget is a
 * rounding error next to the driver's own timeouts (10 s of Mongoose command
 * buffering, 30 s of server selection), which are far too long to spend here.
 */
const STORE_OPERATION_TIMEOUT_MS = 250;

/**
 * The production collection, resolved per operation — and refused, fast,
 * while the connection is down. Resolving `mongoose.connection.collection`
 * always succeeds, connected or not; the command behind it is what buffers.
 */
function productionCollection() {
  if (mongoose.connection.readyState !== 1) {
    throw new Error('rate limit store: database connection is not open');
  }
  return mongoose.connection.collection(RATE_LIMIT_COLLECTION);
}

function isDuplicateKeyError(error) {
  return error != null && error.code === 11000;
}

/**
 * The MongoDB-backed store on its own, with no fallback — exported so the
 * real-database suite can prove the shared-counter behaviour directly.
 *
 * `collection` is a getter, resolved on every operation: the store is built
 * before (or independently of) the connection, exactly as the Admin code
 * resolves `mongoose.connection.collection(...)` at call time.
 */
export function createMongoRateLimitStore({
  name,
  windowMs,
  collection = productionCollection,
  clock = () => new Date(),
} = {}) {
  if (!name) throw new Error('rate limit store requires a limiter name');
  let effectiveWindowMs = windowMs;

  const idFor = (key) => `${name}:${key}`;

  /** Atomically record one hit and return the window state. */
  async function increment(key) {
    if (!effectiveWindowMs) throw new Error('rate limit store used before init');
    const id = idFor(key);
    for (let attempt = 1; attempt <= MAX_INCREMENT_ATTEMPTS; attempt += 1) {
      const now = clock();
      const live = await collection().findOneAndUpdate(
        { _id: id, expiresAt: { $gt: now } },
        { $inc: { count: 1 } },
        { returnDocument: 'after' },
      );
      if (live) return { totalHits: live.count, resetTime: live.expiresAt };

      // No live window: start one. The filter matches only an expired
      // document, so if another instance opened a live window first this
      // upsert becomes an insert attempt and loses with a duplicate-key
      // error — retried above as a plain increment of the winner's window.
      const resetTime = new Date(now.getTime() + effectiveWindowMs);
      try {
        const fresh = await collection().findOneAndUpdate(
          { _id: id, expiresAt: { $lte: now } },
          { $set: { count: 1, expiresAt: resetTime } },
          { upsert: true, returnDocument: 'after' },
        );
        if (fresh) return { totalHits: fresh.count, resetTime: fresh.expiresAt };
      } catch (error) {
        if (!isDuplicateKeyError(error) || attempt === MAX_INCREMENT_ATTEMPTS) throw error;
      }
    }
    // Unreachable in practice (the loop either returns or throws); a hard
    // error here is deliberate — the shared-store wrapper turns it into the
    // in-memory fallback rather than an uncounted request.
    throw new Error('rate limit increment did not converge');
  }

  return {
    // Keys ARE shared with other instances — the double-count guard in
    // express-rate-limit must not mistake this store for a per-process one.
    localKeys: false,
    prefix: `${name}:`,
    init(options) {
      if (options?.windowMs) effectiveWindowMs = options.windowMs;
    },
    increment,
    async get(key) {
      const now = clock();
      const doc = await collection().findOne({ _id: idFor(key), expiresAt: { $gt: now } });
      return doc ? { totalHits: doc.count, resetTime: doc.expiresAt } : undefined;
    },
    async decrement(key) {
      const now = clock();
      await collection().findOneAndUpdate(
        { _id: idFor(key), expiresAt: { $gt: now }, count: { $gt: 0 } },
        { $inc: { count: -1 } },
      );
    },
    async resetKey(key) {
      await collection().deleteOne({ _id: idFor(key) });
    },
    async resetAll() {
      await collection().deleteMany({ _id: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:`) });
    },
  };
}

/**
 * The store production uses: the shared MongoDB store, wrapped so that any
 * failure of it degrades to a per-process MemoryStore instead of reaching
 * the request path (see the failure-mode note at the top of this file).
 */
export function createSharedRateLimitStore({
  name,
  windowMs,
  collection,
  clock = () => new Date(),
  logger,
  fallback = new MemoryStore(),
} = {}) {
  const primary = createMongoRateLimitStore({ name, windowMs, collection, clock });
  let degraded = false;

  /**
   * Races one store operation against the latency budget. The operation is
   * never cancelled (a late hit landing in the shared counter is harmless);
   * its handlers stay attached, so a late rejection is observed, not lost.
   */
  function bounded(operation) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('rate limit store operation timed out')), STORE_OPERATION_TIMEOUT_MS);
      timer.unref?.();
      operation.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (error) => {
          clearTimeout(timer);
          reject(error);
        },
      );
    });
  }

  async function attempt(startOperation, degradedOperation) {
    try {
      const result = await bounded(startOperation());
      if (degraded) {
        degraded = false;
        logger?.info?.({ event: 'rate_limit.store_recovered', limiter: name }, 'rate limit store recovered; shared counting resumed');
      }
      return result;
    } catch (error) {
      if (!degraded) {
        degraded = true;
        logger?.error?.(
          { event: 'rate_limit.store_degraded', limiter: name, err: safeErrorSummary(error) },
          'rate limit store unavailable; counting in process memory until it recovers',
        );
      }
      return degradedOperation();
    }
  }

  return {
    localKeys: false,
    prefix: `${name}:`,
    init(options) {
      primary.init(options);
      fallback.init?.(options);
    },
    async increment(key) {
      return attempt(() => primary.increment(key), () => fallback.increment(key));
    },
    async get(key) {
      return attempt(() => primary.get(key), () => fallback.get?.(key));
    },
    async decrement(key) {
      return attempt(() => primary.decrement(key), () => fallback.decrement(key));
    },
    async resetKey(key) {
      return attempt(() => primary.resetKey(key), () => fallback.resetKey(key));
    },
    async resetAll() {
      return attempt(() => primary.resetAll(), () => fallback.resetAll?.());
    },
    shutdown() {
      fallback.shutdown?.();
    },
  };
}

/**
 * Builds one shared store per limiter, on demand — the shape server.js hands
 * to createApp, and createApp hands (through the Admin surface) to the login
 * limiter. Each limiter gets its own store instance because express-rate-limit
 * initialises the store with that limiter's window; the instances share the
 * collection, separated by their name prefix.
 */
export function createRateLimitStoreFactory({ logger, clock } = {}) {
  return (name, { windowMs } = {}) => createSharedRateLimitStore({ name, windowMs, logger, clock });
}
