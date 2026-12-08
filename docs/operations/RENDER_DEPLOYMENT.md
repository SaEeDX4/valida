# Render deployment — the service definition of record

| | |
| --- | --- |
| Status | **CURRENT.** This document and the `render.yaml` at the repository root together are the deployment definition of record for production. They close security-review finding F-05 (deployment configuration previously lived only in the hosting dashboard) |
| Captured | Reconciled against a read-only Render dashboard capture of **2026-12-06** (Cyber Valida MB workspace) and the repository's own evidence. The dashboard remains where values live; this record is how drift becomes visible. **Amended 2026-12-08** for the two company decisions of that date (§2, §3): `SENTRY_DSN` set on both web services, and auto-deploy on for all three services |
| Governing | `.github/workflows/ci.yml` header (deployment policy), `docs/operations/C6_RUNBOOK_ROLLBACK.md` (how a deploy is undone), `docs/operations/LAUNCH_REQUEST_2026-11-22.md` (the launch configuration this record matches) |

## 1. The three services

All three deploy from this repository, branch `main`, in Render region
**Frankfurt (EU Central)**. The full field-by-field definition is
[`render.yaml`](../../render.yaml); in summary:

| Service | Type | Root | Build | Start / run | Plan class |
| --- | --- | --- | --- | --- | --- |
| `valida-website` | Web (Node) | `frontend` | `npm ci --include=dev && npm run build` | `node server/serve.mjs --host 0.0.0.0 --port $PORT` | 0.5 CPU / 512 MB (upgraded from Free, 2026-12-07 — Free instances spin down when idle) |
| `valida-api` | Web (Node) | `backend` | `npm ci --omit=dev` | `node src/server.js` | 0.5 CPU / 512 MB |
| `valida-scanner` | Cron (Docker) | repository root | `ops/scanner/Dockerfile`, context `.` | the image's entrypoint (no command override) | 2 CPU / 4 GB |

The scanner runs on schedule `0 6 * * *` (06:00 UTC daily). Plan classes are
written in `render.yaml` in the spec-style IDs the dashboard itself reports
(`0.5c-512mb`, `2c-4g` — the classes formerly named Starter and Pro).

## 2. Deployment policy: auto-deploy is ON, behind the merge gate

Auto-deploy is **on** on all three services, and `render.yaml` says so
(`autoDeploy: true`). It was off before — deliberately: deployment was a
separate, owner-authorised act, and every production deploy was an explicit,
commit-specific act by the owner. **The company decision of 2026-12-08
turned auto-deploy on**, with the merge gate unchanged: a merge reaches
production only from a pull request whose full CI suite is green, so
automatic deployment publishes nothing the gate has not already passed.

The cost of the old policy is also on record, and is why it changed: it was
the mechanism behind the December 2026 deployment gap, in which merged,
CI-green work (PRs #12–#17) sat undeployed for twelve days because no
deploy act followed the merges.

The deploy-and-verify checklist is retained — as the verification
procedure after an automatic deploy, and as the fallback release procedure
if the automatic path is ever unavailable or turned off again:

1. merge on green CI;
2. deploy the specific merge commit on each affected service (automatic on
   merge; the fallback is the dashboard: Manual Deploy → the commit);
3. verify live (the service answers, and `X-Valida-Release` names the
   deployed commit — both production processes refuse to run under a
   malformed `RENDER_GIT_COMMIT`, and state it on every response).

## 3. Environment variables: names in the repo, values only in the dashboard

`render.yaml` declares every environment variable production sets, by name
only, each with `sync: false`. No value — secret or otherwise — is ever
written to the repository. Three consequences worth knowing:

- **The declared set is the production set.** Variables the code accepts but
  production does not set are absent on purpose: they take their schema
  defaults (for example the rate-limit and timeout tunings), or the feature
  they switch stays off. One presence is deliberate and load-bearing:
  `SENTRY_DSN` is declared in `render.yaml` and set on both web services
  (the value lives only in the dashboard), so production error monitoring
  is enabled — the integration was built earlier and activated, under the
  company decision of 2026-12-08, by setting this variable alone. It is
  not declared for the scanner, which has no monitoring, by design. And
  one absence remains load-bearing: the Admin block is exactly the seven
  variables declared for `valida-api` — the optional Admin tunings
  (`ADMIN_ARGON2_*`, `ADMIN_LOGIN_RATE_LIMIT_MAX`,
  `ADMIN_SESSION_PREVIOUS_SECRETS`) are unset and take the code's fixed
  policy values.
- **Host-provided variables are not declared.** Render injects `PORT`,
  `RENDER_GIT_COMMIT` and the other `RENDER_*` values itself; both
  production processes read `RENDER_GIT_COMMIT` as their release identity.
- **The scanner sets exactly one variable** (`RESUME_SCANNER_MONGODB_URI`,
  a database user with the `valida_resume_scanner` role only). Its optional
  `SCANNER_*` tunings and `CLAMD_HOST`/`CLAMD_PORT` are unset: the defaults
  apply, and clamd runs on loopback inside the same container.

## 4. Keeping this record true

- Any dashboard change to a covered field (build/start command, root
  directory, plan, region, schedule, auto-deploy, a variable's *presence*)
  is incomplete until the same change is made in `render.yaml` in the same
  piece of work — and vice versa: a `render.yaml` change that the dashboard
  does not reflect is drift, not intent.
- At each production deploy, the deployer confirms the dashboard still
  matches this file for the service being deployed, and records any
  difference in the release note rather than fixing it silently.
- Not covered by this record (dashboard- or provider-side, by design):
  custom domains and TLS, the workspace plan, log drains, and the MongoDB
  Atlas configuration. Health-check paths are not recorded in the current
  dashboard configuration; the API exposes a dependency-free liveness
  endpoint (`GET /api/v1/health`) if the company chooses to set one.
