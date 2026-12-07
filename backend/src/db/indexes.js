/**
 * Required MongoDB indexes — 10_DATA_MODEL.md sections 66-68, 97, 113, 128-132.
 *
 * THE SINGLE SOURCE OF TRUTH for every application-defined index. The check
 * script, the apply script and the tests all read this list, so the definition
 * cannot drift between "what we create" and "what we verify".
 *
 * Indexes are declared HERE rather than with `index: true` on the schema and
 * Mongoose autoIndex. Autoindex builds indexes implicitly on first use, which
 * is unpredictable in production and hides conflicts; an explicit, repeatable
 * command that an operator runs and can inspect is the deployable behaviour
 * (Doc 15).
 *
 * Deliberately NOT here:
 *   - any TTL index on applications (Doc 10 section 127 — deleting only the
 *     MongoDB record would orphan the private resume object);
 *   - { status: 1, submittedAt: -1 } on applications (section 130 — Phase 3);
 *   - any speculative future index.
 */

/** Key order and direction are significant and are compared exactly. */
export const REQUIRED_INDEXES = [
  {
    collection: 'jobs',
    name: 'slug_unique',
    key: { slug: 1 },
    options: { unique: true },
    reason: 'Doc 10 section 66 — public Job identity is the slug; it must be globally unique.',
  },
  {
    collection: 'jobs',
    name: 'public_listing',
    key: { status: 1, publishedAt: -1, closesAt: 1, createdAt: -1 },
    options: {},
    reason: 'Doc 10 section 67 — supports the public Careers listing query.',
  },
  {
    collection: 'applications',
    name: 'job_submittedAt',
    key: { jobId: 1, submittedAt: -1 },
    options: {},
    reason: 'Doc 10 section 128 — listing Applications for one Job, newest first.',
  },
  {
    collection: 'applications',
    name: 'candidateEmail_job_submittedAt',
    key: { 'candidate.emailNormalized': 1, jobId: 1, submittedAt: -1 },
    options: {},
    reason:
      'Doc 10 section 129 — operational duplicate review. Explicitly NOT unique: ' +
      'the same person may legitimately apply to different roles, or reapply.',
  },
  {
    collection: 'applications',
    name: 'idempotency_keyHash_unique',
    key: { 'idempotency.keyHash': 1 },
    options: { unique: true },
    reason:
      'Doc 10 section 113 — the database-level final protection against two ' +
      'concurrent requests creating duplicate Applications from one submission.',
  },
  {
    collection: 'applications',
    name: 'resume_storageKey_unique',
    key: { 'resume.storageKey': 1 },
    options: { unique: true },
    reason: 'Doc 10 section 97 — one stored resume object belongs to one Application.',
  },
  // B7 — recipient suppression (RECIPIENT_SUPPRESSION_DESIGN.md rev 8 §3.1; OD-2026-11-04-02).
  {
    collection: 'recipient_suppressions',
    name: 'suppression_lookup_unique',
    key: { 'lookup.keyId': 1, 'lookup.digest': 1, scope: 1 },
    options: { unique: true },
    reason: 'Suppression design §3.1 — one document per address and scope under one key; concurrent adds converge on it.',
  },
  {
    collection: 'recipient_suppressions',
    name: 'suppression_state_updatedAt',
    key: { state: 1, updatedAt: -1 },
    options: {},
    reason: 'Suppression design §3.1 — operator listing.',
  },
  {
    collection: 'recipient_suppressions',
    name: 'suppression_sourceApplication',
    key: { 'sources.applicationId': 1 },
    options: {},
    reason: 'Suppression design §3.1 — deletion coordination (forget) and re-keying.',
  },
  {
    collection: 'recipient_suppressions',
    name: 'suppression_coverage_lookups',
    key: { state: 1, scope: 1, 'lookups.keyId': 1 },
    options: {},
    reason: 'Suppression design §3.1, §4.4 (rev 8.2) — the bounded key-coverage check on every acknowledgement attempt, over every lookup (primary and alias).',
  },
  {
    collection: 'recipient_suppressions',
    name: 'suppression_lookups_match',
    key: { 'lookups.keyId': 1, 'lookups.digest': 1 },
    options: {},
    reason: 'Suppression design §3.1, §3.2 (rev 8.2) — the send-path match: one index point lookup per configured key, stable across key moves.',
  },
  {
    collection: 'recipient_suppressions',
    name: 'suppression_pruneSeq',
    key: { pruneSeq: -1 },
    options: {},
    reason: 'Suppression design §3.1, §9.6 (rev 8.3) — the send path reads the highest prune sequence before and after its coverage and match reads (one index point read each).',
  },
  // E1-E5 — the Recruitment Admin (OD-2026-11-21-01).
  {
    collection: 'admins',
    name: 'admin_emailNormalized_unique',
    key: { emailNormalized: 1 },
    options: { unique: true },
    reason: 'Doc 10 section 145 — one Admin per normalized email.',
  },
  {
    collection: 'audit_events',
    name: 'audit_resource_occurredAt',
    key: { 'resource.type': 1, 'resource.id': 1, occurredAt: -1 },
    options: {},
    reason: 'Doc 10 section 154 — the history of one resource, newest first.',
  },
  {
    collection: 'audit_events',
    name: 'audit_actor_occurredAt',
    key: { 'actor.type': 1, 'actor.id': 1, occurredAt: -1 },
    options: {},
    reason: 'Doc 10 section 154 — what one actor did, newest first.',
  },
  {
    collection: 'audit_events',
    name: 'audit_occurredAt',
    key: { occurredAt: -1 },
    options: {},
    reason: 'Doc 11 section 198 — the owner audit view, newest first.',
  },
  {
    collection: 'admin_sessions',
    name: 'admin_session_expires_ttl',
    key: { expires: 1 },
    options: { expireAfterSeconds: 0 },
    reason: 'Doc 11 section 98 — session documents expire at their absolute lifetime (TTL), never kept as business records.',
  },
  {
    collection: 'admin_sessions',
    name: 'admin_session_principal',
    key: { 'session.principalId': 1 },
    options: {},
    reason: 'Doc 11 sections 92, 101-103 — revoke or list the sessions of one Admin.',
  },
  {
    collection: 'rate_limit_counters',
    name: 'rate_limit_window_ttl',
    key: { expiresAt: 1 },
    options: { expireAfterSeconds: 0 },
    reason:
      'F-02 remediation — shared rate-limit counters (middleware/rateLimitStore.js) expire with their ' +
      'window and are never business records. The store also treats an expired document as a fresh ' +
      'window atomically, so correctness never depends on the TTL monitor\'s timing.',
  },
  {
    collection: 'applications',
    name: 'status_submittedAt',
    key: { status: 1, submittedAt: -1 },
    options: {},
    reason: 'Doc 10 section 130, Doc 12 sections 153-154 — the Admin list filtered by status, newest first.',
  },
  // D3 — aggregate website counters (modules/analytics): anonymous daily
  // aggregates, infrastructure state like the rate-limit counters above.
  {
    collection: 'analytics_counters',
    name: 'analytics_counter_expiry_ttl',
    key: { expiresAt: 1 },
    options: { expireAfterSeconds: 0 },
    reason:
      'D3 — each daily counter expires 25 months after its day (the retention the D3 decision set); ' +
      'the counters are anonymous aggregates, never business records. The read path filters by day, ' +
      'so correctness never depends on the TTL monitor\'s timing.',
  },
  {
    collection: 'analytics_counters',
    name: 'analytics_day_event',
    key: { day: -1, event: 1 },
    options: {},
    reason: 'D3 — the Admin analytics read (modules/analytics) lists counters by day range, optionally for one event.',
  },
];

/** Option keys that make an existing index incompatible if they differ. */
export const SIGNIFICANT_OPTIONS = ['unique', 'sparse', 'partialFilterExpression', 'expireAfterSeconds', 'collation'];

/** Key order matters in a compound index, so the comparison preserves it. */
export function keysEqual(expected, actual) {
  const expectedEntries = Object.entries(expected);
  const actualEntries = Object.entries(actual ?? {});
  if (expectedEntries.length !== actualEntries.length) return false;
  return expectedEntries.every(
    ([field, direction], position) =>
      actualEntries[position][0] === field && Number(actualEntries[position][1]) === Number(direction),
  );
}

/**
 * Compares the significant options of an existing index with what is required.
 *
 * Absent and false are treated as equivalent, because MongoDB omits
 * `unique: false` rather than storing it.
 */
export function optionsCompatible(required, actual) {
  return SIGNIFICANT_OPTIONS.every((option) => {
    const wanted = required[option];
    const found = actual?.[option];
    if (option === 'partialFilterExpression' || option === 'collation') {
      return JSON.stringify(wanted ?? null) === JSON.stringify(found ?? null);
    }
    if (option === 'expireAfterSeconds') {
      // 0 is a real TTL ("expire immediately"), so this is compared by value,
      // not truthiness: any TTL where none is required is incompatible.
      return (wanted ?? null) === (found ?? null);
    }
    return Boolean(wanted) === Boolean(found);
  });
}

/**
 * Compares required indexes against what the database actually reports.
 *
 * Matching is by KEY, not by name: an index created under another name still
 * satisfies the requirement, while an index with the right name but the wrong
 * keys does not.
 *
 * @returns {{satisfied: Array, missing: Array, incompatible: Array}}
 */
export function diffIndexes(required, actualByCollection) {
  const satisfied = [];
  const missing = [];
  const incompatible = [];

  for (const requirement of required) {
    const existing = actualByCollection[requirement.collection] ?? [];
    // MongoDB can hold several indexes on one key pattern (differing, say, in
    // collation), so a compatible one anywhere satisfies the requirement.
    const sameKey = existing.filter((index) => keysEqual(requirement.key, index.key));
    const compatible = sameKey.find((index) => optionsCompatible(requirement.options, index));

    if (compatible) {
      satisfied.push({ requirement, actual: compatible });
    } else if (sameKey.length > 0) {
      incompatible.push({ requirement, actual: sameKey[0] });
    } else {
      missing.push(requirement);
    }
  }

  return { satisfied, missing, incompatible };
}
