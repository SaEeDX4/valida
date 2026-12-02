# Owner record 2026-12-02 — renewal of the audit exception for GHSA-fc5q-39xc-vjpf

| | |
| --- | --- |
| Date | 2026-12-02 00:59 America/Vancouver = **2026-12-02T07:59:00Z** |
| Decided by | Shervin Fallahdoust (Valida), by email |
| Source | The decision paper "CI audit-gate exception for `picomatch` (F-03)" (2026-12-01, prepared from finding F-03 of the Valida website security review), Option 1: renew the exception for a further 90 days at the same exact scope, with a standing instruction to clear it early the moment a fixed `picomatch` release appears. Approved by Shervin Fallahdoust by email on 2026-12-02; implementation ordered by Saeed |
| Recorded by | Claude, on branch `audit-exception-renewal-dec2026` |
| Governing | Doc 00 §5 (change control); Doc 13 §136 (dependency scanning in CI), §137 (a high-risk dependency issue is release-blocking until mitigated, upgraded or **explicitly risk-accepted**), §310 (risk acceptance: reason, risk, assets, mitigating control, owner, expiry), SEC-100; Doc 15 (CI); Doc 18 C6 §178 |
| Not an owner-decision identifier | No `OD-` identifier is allocated. This record cannot be used as `RECRUITMENT_PUBLIC_AUTHORISATION` |

## 1. Decision — renew the audit exception

The audit exception for **GHSA-fc5q-39xc-vjpf** recorded in owner record
2026-11-18-01 §2 is renewed, at exactly the same scope, under the approval named
above. This record supersedes that record's **period** from the approval instant
(§2 below), so coverage is continuous: there is no gap and no overlap. Decision A
of owner record 2026-11-18-01 (the `mongo:8.0` digest pin) is untouched, and the
exception's advisory, range, approved versions and per-package scope are
byte-identical to the 2026-11-18 record.

**Early clear (standing instruction, part of the approved decision):** the moment
a patched `picomatch` release appears, the gate fails on its own
(`REMEDIATION AVAILABLE`) and the removal procedure in §2 replaces the exception.
The exception is not to run to its expiry when a fix exists.

### The period the gate can record

Stated exactly, because it shapes the period in §2:

- `ops/ci/audit-gate.mjs` (`loadPolicy`) refuses any exception whose period is not
  **exactly 30 days**, and its control tests pin that refusal
  (`audit-gate.test.mjs`: "the policy refuses a period that is not exactly
  30 days"). The gate applies the **first** policy entry matching an advisory
  (`exceptionFor`), and the control tests pin exactly one exception.
- A single 90-day window, or a second same-advisory entry, therefore cannot be
  recorded without amending the gate and its controls — a change to the control
  itself, which the approved decision does not make and this record does not make.

This record therefore effects the renewal as a **30-day window from the approval
instant** (§2), under the approved decision. Completing the approved 90 days
takes one of:

- two further renewals, each a **new** owner record with its own 30-day window,
  decided and recorded before the running window expires — the natural
  continuation points are decisions at the 2027-01-01 and 2027-01-31 window
  boundaries, giving continuous coverage to **2027-03-02T07:59:00Z**; or
- a separate owner decision amending the gate's exactly-30-days rule, with its
  control tests updated in the same change.

**If neither happens by the expiry:** CI fails, and continuing needs a **new**
owner decision (a new record, a new fixed period). Editing the dates is not a
continuation of this one.

## 2. The renewed exception

| Element (Doc 13 §310) | Content |
| --- | --- |
| **Advisory** | **GHSA-fc5q-39xc-vjpf** (CVE-2026-112366): `picomatch` `<=4.0.7`, ReDoS via repeated single-branch extglobs; high |
| **Reason** | No patched `picomatch` release exists — verified 2026-12-01: 4.0.7 is the latest published version, so upgrading the carrying dev dependencies still resolves to 4.0.7. npm's suggested "fix" is a semver-major *downgrade* of vite/vitest, which is not a remediation |
| **Risk** | A crafted glob pattern could block the event loop of the process that evaluates it |
| **Affected assets** | Development and build tooling only: `vite`, `vitest`, `tinyglobby`, `fdir`, `@vitest/coverage-v8` (backend), `@vitejs/plugin-react` (frontend). Not in the API runtime; not in the browser bundle |
| **Mitigating controls** | The patterns are the repository's own configuration, never request input. The production dependency audit is clean. The gate fails if any part of this changes (below) |
| **Owner** | Shervin Fallahdoust (Valida) |
| **Period** | **Start `2026-12-02T07:59:00Z`; expiry `2027-01-01T07:59:00Z`** — exactly 30 days, the period the gate enforces (§1), recorded once, here and in `ops/ci/audit-policy.json`. **Never extended automatically.** At the expiry the gate fails |
| **Exact scope** | Package `picomatch` at `node_modules/picomatch`, version **4.0.7** only, advisory range `<=4.0.7` as reviewed. The dependent packages, node paths and versions listed per package in `ops/ci/audit-policy.json` (backend: vite 8.3.3, vitest 5.0.3, @vitest/coverage-v8 5.0.3, tinyglobby 0.2.17, fdir 6.5.0; frontend: vite 8.2.4, vitest 5.0.3, @vitejs/plugin-react 6.1.1, tinyglobby 0.2.17, fdir 6.5.0), each a development dependency in the lock file — identical to owner record 2026-11-18-01 |
| **Mechanism** | `ops/ci/audit-gate.mjs` with `ops/ci/audit-policy.json`, in the `backend` and `frontend` CI jobs. It runs `npm audit --json` over **all** dependencies (no `--omit=dev`), keeps the raw report and npm's exit code as a CI artifact, and reports **PASS WITH APPROVED EXCEPTION**, naming the advisory and the period, on every run |
| **It fails on** | any other finding at high or above (the existing `--audit-level=high` policy); the advisory outside the reviewed versions, node paths or dependent packages; production exposure; a changed advisory range; **a patched `picomatch` release appearing** (remediation is then required); audit, registry or network errors; malformed or unsupported reports or lock files; before the start; at or after the expiry |
| **Not used** | `--omit=dev`, `continue-on-error`, unconditional success, a blanket ignore list |

The gate's control tests pin the current window (the policy assertion, the
in-force instant, the expiry-boundary assertions and the CLI expiry run). Those
pins move to this record's window in the same change; every semantic assertion
is unchanged, including the exactly-30-days refusal.

### Removal procedure

When a patched `picomatch` release appears, the gate fails on its own
(`REMEDIATION AVAILABLE`). On that failure, or on the expiry, whichever comes
first:

1. Update within the existing ranges, e.g. `npm update picomatch` in `backend/` and `frontend/` (or the smallest supported release that leaves the advisory's range).
2. Confirm `npm audit --json` no longer reports GHSA-fc5q-39xc-vjpf.
3. Delete the exception object from `ops/ci/audit-policy.json`; the gate then reports `PASS`.
4. Run `node --test ops/ci/audit-gate.test.mjs`, replacing its fixtures with the new reports.
5. Record the removal in a new owner record.

## 3. Unchanged

- Decision A of owner record 2026-11-18-01 — the `mongo:8.0` digest pin — is untouched.
- The exception's scope, advisory range and approved versions are byte-identical to the 2026-11-18 record; only the period and this decision reference change.
- **Outside this authorisation:** any change to the gate's own rules, including its exactly-30-days period rule and its first-match application of exceptions; history rewriting and unrelated refactoring.
