# Changelog

All notable changes to the Valida platform are recorded here, newest first.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Dates are the dates the work was accepted or merged, as evidenced by the
repository history and the decision records in `docs/review/`. States are
kept separate throughout: accepted, merged and deployed are different facts.

## [Unreleased]

### Changed

- Repository tidy-up: rewritten README, standard project files
  (`SECURITY.md`, `CONTRIBUTING.md`, `LICENSE`, changelog), documentation
  index and GitHub templates. The milestone status tables that used to live
  in the README are preserved in this changelog.

## 2026-12-01 — Owner-name cleanup

### Removed

- The real initial role definition file
  (`backend/provisioning/jobs/cybersecurity-specialist.json`) and every
  occurrence of the owner's personal name from the working tree, at the
  owner's instruction (PR #9). Provisioning tests and the backend README now
  use synthetic definitions and operator-supplied files.

## 2026-11-24 — Privacy Notice and public-site completion (PRs #5–#7)

### Added

- Privacy Notice for collecting applications, with verified provider facts
  only (PR #7).
- Contact page with the owner-approved company email and address (PR #5).

### Changed

- Recruitment postings support EUR pay and full-time-or-part-time postings,
  with a start-up check on candidate acknowledgements (PR #6).
- JobPosting structured data records an on-site worksite where applicable.

## 2026-11-22 — Launch preparation and Admin hardening (PRs #3–#4)

### Added

- Consolidated launch request for the complete site
  (`docs/operations/LAUNCH_REQUEST_2026-11-22.md`), superseding the
  2026-11-21 request's plan sections: Render hosting and scanning, MongoDB
  Atlas Flex storage and recovery, Bluehost / Titan domains, DNS and email.

### Changed

- The least-privilege API role now covers the Admin collections
  (`admins`, `admin_sessions`, `audit_events`) and Job management.
- D-3 corrections: the Admin stays closed on a restored database until it is
  re-baselined, is bound to its database, and recovery runs are single,
  owner-bound and revocable (PR #4).

## 2026-11-21 — Release E: Recruitment Admin (PR #2) and launch act I

### Added

- Release E (E1–E5): Admin authentication (Argon2id, sessions, CSRF, MFA),
  the Admin shell, Job management, secure résumé review (a résumé opens only
  after a `CLEAN` scan verdict), and application status, notes, audit and
  communications — in `frontend/src/admin` and the backend API.
- E1 correction: MFA enrolment, activation and reset complete in one
  write-time-checked write.

### Changed

- `main` fast-forwarded to the owner-accepted release SHA `2b39e8e` (act I)
  after the C6 hosted review and H2 session passed.

## 2026-11-20 — C6 hosted review and launch readiness

### Added

- Launch readiness record (`docs/operations/LAUNCH_READINESS_2026-11-20.md`):
  C6 Review complete except the H2 hosted items; CI 9/9; restore recovery
  verified; rollback rehearsed.

## Release C — Production public launch (C1–C6)

### Added

- C1: Careers reads the real Jobs API (`GET /api/v1/jobs`).
- C2: Job Detail reads the real Job, including closed and unavailable states.
- C3: Apply submits to the real Application API with idempotent submission;
  the critical browser E2E suite proves the flow against the real stack.
- C4: SEO layer — canonical URLs, Open Graph, JobPosting, sitemap and
  robots.txt — plus the document server that serves each public route with
  its real HTTP status and metadata; Privacy and Legal production checks.
- C5: Integrated site quality (owner-accepted 2026-11-15).
- C6: Production infrastructure — recruitment mode in the API, visitor-aware
  Job documents, private Review access, S3-compatible private résumé
  storage, enforced CSP and security headers with the `X-Valida-Release`
  header, Sentry monitoring, the CI and backup workflow files, the
  read-only review-host checker, runbooks, and the résumé backup copy with
  manifest, deletion log and restore gate. Tasks C6-T1 to C6-T5 were
  owner-accepted individually.

## Release B — Backend (B1–B7)

### Added

- B1: Express foundation — validated configuration, security headers, CORS,
  request correlation, structured logging, rate limiting, canonical error
  model, health and readiness, graceful shutdown.
- B2: MongoDB connection, `Job` and `Application` models, indexes and the
  index check/apply commands.
- B3: Job provisioning from a validated definition file and the public Jobs
  API.
- B4: Private résumé storage and validation.
- B5: Application submission workflow.
- B6: Notification integration over SMTP (Bluehost Professional Email /
  Titan), owner-accepted with four recorded NOT TESTED limitations.
- B7: Backend security, failure and QA gate, including recipient suppression.

## Release A — Public frontend foundation (A1–A6)

### Added

- A1: Repository, Node 24 runtime, frontend and backend scaffolds.
- A2: Design system — tokens, typography, shared UI, the Security Field
  visual and the contrast gate.
- A3: Brand assets, router, header, footer, skip link and the branded 404.
- A4: Home, About, Privacy and Legal pages with canonical copy.
- A5: Careers, Job Detail and Apply states against an API boundary, with
  regional job presentation.
- A6: Route-level accessibility, metadata, keyboard support and the
  production-build quality budget gates.
