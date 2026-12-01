# Valida

**Secure systems. Deliberate engineering.** — the public website and recruitment platform for Valida, live at **[cybervalida.com](https://cybervalida.com)**.

[![CI](https://github.com/SaEeDX4/valida/actions/workflows/ci.yml/badge.svg)](https://github.com/SaEeDX4/valida/actions/workflows/ci.yml)

One repository containing a React + Vite frontend (public site and Recruitment
Admin), an Express API backed by MongoDB, and a Playwright end-to-end suite.
The public Careers flow — job listings, job detail and applications — runs
against the real API and database; the site never shows invented roles.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, React Router — [`frontend/package.json`](frontend/package.json) |
| Admin | Release E Recruitment Admin, part of the frontend app — [`frontend/src/admin/`](frontend/src/admin) |
| Document server | Node.js server that serves the built site with real HTTP statuses, metadata and security headers — [`frontend/server/`](frontend/server) |
| Backend | Node.js 24, Express 5, Mongoose — [`backend/package.json`](backend/package.json) |
| Database | MongoDB (production: MongoDB Atlas) |
| Unit / component tests | Vitest (frontend and backend) |
| Browser tests | Playwright — [`e2e/package.json`](e2e/package.json) |
| Hosting | Render (API and document server); DNS and email on Bluehost / Titan |

## Architecture

```
valida/
├── frontend/            Public site + Recruitment Admin (React + Vite)
│   ├── src/             Pages, components, features, and src/admin (Release E Admin)
│   ├── server/          Document server for the production build
│   ├── scripts/         Build-time quality gates
│   └── public/          Static assets
├── backend/             Express API (API base path /api/v1)
│   ├── src/             App, routes, models, services, integrations
│   ├── tests/           Vitest suites (offline, database, backup, recovery, …)
│   └── scripts/         Operator commands (provisioning, indexes, backup, ops)
├── e2e/                 Playwright critical browser suites against the real stack
├── ops/                 CI audit gate, review-host checker, résumé scanner image
├── docs/                Architecture, operations, QA evidence and decision records
└── .github/workflows/   CI, E2E and backup-freshness workflows
```

## Quick start

Prerequisite: **Node.js 24** (pinned in [`.nvmrc`](.nvmrc) and in each
package's `engines`). Each package installs independently with `npm ci`.

### Windows (PowerShell)

```powershell
cd frontend; Copy-Item .env.example .env; npm ci; cd ..
cd backend;  Copy-Item .env.example .env; npm ci; cd ..
```

### macOS / Linux

```bash
(cd frontend && cp .env.example .env && npm ci)
(cd backend && cp .env.example .env && npm ci)
```

The `.env` files are git-ignored and never committed; the committed
`.env.example` files contain safe placeholders only. The backend loads
`backend/.env` natively through Node's `--env-file-if-exists` flag; Vite loads
`frontend/.env` automatically and only `VITE_*` variables reach the browser.

### Run locally

```powershell
# Terminal 1 — backend (needs MONGODB_URI in backend/.env and a reachable MongoDB)
cd backend; npm run dev

# Terminal 2 — frontend
cd frontend; npm run dev        # http://localhost:5173
```

See [`backend/README.md`](backend/README.md) for the API, its configuration
and its operator commands, and [`frontend/README.md`](frontend/README.md) for
the frontend packages.

## Testing

| Suite | Command |
| --- | --- |
| Frontend unit/component | `cd frontend && npm test` |
| Frontend full quality gate | `cd frontend && npm run verify:quality` (build + budgets + tests) |
| Backend (offline) | `cd backend && npm test` |
| Backend database suites | `cd backend && npm run test:db` (and `test:backup`, `test:recovery`, `test:mongo-roles`; need MongoDB) |
| Browser E2E | `cd e2e && npm run test:e2e` — see [`e2e/README.md`](e2e/README.md) |

GitHub Actions runs the `ci` and `e2e` workflows on pull requests into
`main`. The `backup-freshness` workflow is included in
[`.github/workflows/`](.github/workflows) and activates once its protected
GitHub environment is configured.

## Deployment

Production runs on **Render** (API and document server) with **MongoDB Atlas**
as the database. The governing launch record is
[`docs/operations/LAUNCH_REQUEST_2026-11-22.md`](docs/operations/LAUNCH_REQUEST_2026-11-22.md);
readiness, runbooks and operating procedures live in
[`docs/operations/`](docs/operations). Deployment is a separate, explicitly
authorised act — merging to `main` does not deploy.

## Documentation

The full documentation index is [`docs/README.md`](docs/README.md). Highlights:

- [`docs/architecture/`](docs/architecture) — design proposals and decisions
- [`docs/operations/`](docs/operations) — launch records, runbooks, procedures
- [`docs/review/`](docs/review) — the owner decision and acceptance ledger
- [`docs/qa/`](docs/qa) — QA evidence archive
- [`CHANGELOG.md`](CHANGELOG.md) — release history (Releases A–E and the public launch)

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for branch, commit and pull-request
conventions. Work is reported in four separate states — implemented, tested,
merged, deployed — and one never implies another.

## Security

Please report vulnerabilities privately through GitHub's private
vulnerability reporting — see [`SECURITY.md`](SECURITY.md). Do not open a
public issue for a security report.

## Licence

Proprietary. Copyright (c) 2026 Valida. All rights reserved — see
[`LICENSE`](LICENSE).
