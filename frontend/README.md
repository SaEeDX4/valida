# Valida frontend

React + Vite application for the Valida platform: the public website and the
Release E Recruitment Admin.

| | |
| --- | --- |
| Runtime | Node.js `>=24.0.0 <25.0.0`, ESM |
| Framework | React 19, Vite 8, React Router |
| Public routes | Home, About, Careers, Job Detail, Apply, Privacy, Legal, Contact, 404 |
| Admin | Release E Recruitment Admin in `src/admin/`, served under `/admin` |
| Document server | `server/` — serves the production build with real HTTP statuses, metadata and security headers |

The public Careers flow reads the real backend API: Careers lists what
`GET /api/v1/jobs` returns, Job Detail reads `GET /api/v1/jobs/<slug>`, and
Apply submits to `POST /api/v1/jobs/<slug>/applications`. Controlled
development fixtures exist for UI review only and cannot be activated in a
production build.

## Commands

Run from `frontend/`:

| Command | Purpose |
| --- | --- |
| `npm ci` | Clean reproducible install from `package-lock.json` |
| `npm run dev` | Vite dev server on <http://localhost:5173> |
| `npm run build` | Production build into `frontend/dist/` |
| `npm run preview` | Serve the built output on <http://localhost:4173> |
| `npm run serve:documents` | Serve the built output with the production document behaviour (real statuses, metadata, sitemap, robots) |
| `npm test` | Run the Vitest suite once (components, axe, contrast) |
| `npm run test:watch` | Run the suite in watch mode |
| `npm run verify:budgets` | Measure `dist/` against the quality budgets (run after `build`) |
| `npm run verify:quality` | Build, run the budget gate, then the full suite |

## Environment

Copy `.env.example` to `.env` before running. Vite loads it automatically;
only variables prefixed `VITE_` are exposed to the browser bundle. The
`.env` file is git-ignored and never committed.
