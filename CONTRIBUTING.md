# Contributing to Valida

This repository is developed milestone-by-milestone under the owner's
direction. The conventions below are the ones the existing history follows.

## Branches

- One work branch per change, branched from the current `main`
  (historically named after the work, e.g. `c5-work`, `launch-public-site`).
- `main` is the integration branch. Changes reach it by pull request.
- Accepted commits are never rewritten: no rebase, amend, squash or
  force-push of a commit the owner has accepted, on any branch.
- Publication, merging and deployment are separate decisions; none follows
  automatically from the others.

## Commits

- Subject style: a short scope prefix, a colon, then an imperative summary —
  for example `Recruitment: EUR pay, full-time-or-part-time postings`,
  `Privacy Notice: verified provider facts only`,
  `E1-E5: least-privilege API role`.
- One logical change per commit. Records and decisions are committed as
  their own commits, not folded into code changes.

## Pull requests

- Open a pull request into `main` and complete the pull-request template.
- Run the affected package tests before opening the PR:
  - `cd frontend && npm test` (or `npm run verify:quality` for the full gate)
  - `cd backend && npm test`
  - `cd e2e && npm run test:e2e` when the change touches the browser flow
- CI (`ci` and `e2e` workflows) must pass on the PR.

## Reporting state — the four states

Progress is always reported in four separate states, and one never implies
another:

- **Implemented** — the code or document exists.
- **Tested** — the relevant suites were run and their results are stated.
- **Merged** — the change is contained in `main`.
- **Deployed** — the change is running in production.

Acceptance and deployment are the owner's decisions and are recorded in
[`docs/review/`](docs/review).

## House rules

- Never commit `.env` files, credentials, private evidence, logs, database
  files or build output. Committed `.env.example` files hold placeholders only.
- Documentation describes behaviour; it is never evidence that the behaviour
  works. Claims of "tested" require a test run.
- Operational scripts must validate their input and follow the same business
  rules as the API — they must not become a shadow admin system.
