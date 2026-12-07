import { checkTestDatabaseTarget } from '../../scripts/test-database.mjs';
import { RATE_LIMIT_COLLECTION } from '../../src/middleware/rateLimitStore.js';

/**
 * Entry guard for every real-database test file (the global setup applies the
 * same check once before any file runs).
 *
 * Judged on the environment this test process was LAUNCHED with, before any
 * test builds a child environment that overrides MONGODB_URI. Throws — failing
 * the file — rather than skipping, so the database suite can never report
 * success without having touched a database, and never runs against a target
 * that is not an explicitly disposable test database.
 *
 * @returns {{ uri: string, databaseName: string }}
 */
export function requireTestDatabase() {
  const result = checkTestDatabaseTarget({ env: process.env });
  if (!result.ok) {
    throw new Error(
      `${result.reason} The real-database suite does not skip: run \`npm run verify:b2\`, ` +
        'which reports a missing or refused database as a failed gate.',
    );
  }
  return { uri: result.uri, databaseName: result.databaseName };
}

/**
 * Second line of defence, checked immediately before anything destructive
 * (deleteMany, dropIndex): the live connection must be to the database the
 * guard approved, by name, not merely to whatever the URI resolved to.
 */
export function assertConnectedToTestDatabase(connection, expectedName) {
  if (connection?.readyState !== 1 || connection.name !== expectedName) {
    throw new Error('Refusing a destructive test operation: not connected to the approved test database.');
  }
}

/**
 * Resets the shared rate-limit counters — part of a suite's clean state
 * since F-02. The production wiring (src/server.js) counts in the
 * `rate_limit_counters` collection of the very database these suites run
 * against, and every suite's requests arrive from the same loopback
 * address, so without a reset one suite's requests spend another suite's
 * budgets (the Apply budget is 10 per 15 minutes): a submission a suite
 * expects to accept is refused 429 because an earlier suite — or an
 * earlier test in the same suite — already spent the shared counter.
 * Suites that boot the real server composition call this from the same
 * cleanup hook that clears their Jobs and Applications, so each test
 * starts from clean limiter state exactly as it starts from clean
 * records. Production counters are untouched by this: it runs only in
 * test processes, against the guarded test database, under the same
 * connection assertion as every other destructive test operation.
 */
export async function clearRateLimitCounters(connection, expectedName) {
  assertConnectedToTestDatabase(connection, expectedName);
  await connection.collection(RATE_LIMIT_COLLECTION).deleteMany({});
}
