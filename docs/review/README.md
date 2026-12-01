# docs/review — owner decision and acceptance ledger

This directory is the project's record of decisions. Every milestone
acceptance, owner decision and review package lives here, so that *why* the
system is the way it is can always be traced to a dated, explicit record.

## How to read it

- `OWNER_DECISION_*.md` — a single decision by the owner, with its ID
  (for example `OD-2026-11-09-01`) and date in the filename.
- `OWNER_RECORD_*.md` — the record of an event: an acceptance, a publication,
  a hosted review — what was decided, at which commit, and what was verified.
- `<stage>_*.md` (for example `B6_*`, `B7_*`, `C6_*`) — the review and
  acceptance packages prepared for that stage: decision packages, checklists,
  remaining-blocker lists and publication manifests.

## Conventions

- Records are never edited after the fact. A later status is recorded in a
  new document that supersedes or amends the earlier one.
- Acceptance, publication (branch pushed), merge and deployment are recorded
  as separate states; a record states exactly which of them it covers.
- Commit SHAs named in a record are the ground truth for what was accepted.
