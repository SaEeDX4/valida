# docs/operations — launch records, runbooks and procedures

Operating documents for running Valida in production: how the launch was
requested and executed, what to do when something fails, and the recurring
procedures the owner performs.

## Contents

- **Launch records** — `LAUNCH_READINESS_2026-11-20.md` (readiness),
  `COMPLETE_LAUNCH_REQUEST_2026-11-21.md` (first consolidated request) and
  `LAUNCH_REQUEST_2026-11-22.md` (corrected request). The 2026-11-22 request
  **governs**: it supersedes §§3–5 of the 2026-11-21 request.
- **Runbooks** — `C6_RUNBOOK_FIRST_HOSTED_RUN.md`,
  `C6_RUNBOOK_FAILURE_HANDLING.md`, `C6_RUNBOOK_ROLLBACK.md`, and the hosting
  stage assignment `C6_HOSTING_STAGE_ASSIGNMENT.md`.
- **Deployment definition of record** — `RENDER_DEPLOYMENT.md`, the companion
  to the `render.yaml` Blueprint at the repository root: what the three
  production Render services are, the auto-deploy-off policy, and how the
  record is kept reconciled with the dashboard.
- **Procedures** — the bounce-handling procedures (`B6_BOUNCE_PROCEDURE_DRAFT.md`,
  `BOUNCE_PROCEDURE_FA.md`), the monthly offline email-backup procedure
  (`EMAIL_BACKUP_MONTHLY_PROCEDURE_FA.md`, in Persian), and the Built by
  Valida badge sign-off procedure (`BADGE_SIGNOFF_PROCEDURE.md`) — how a
  product earns, keeps and can lose the badge the published standard
  describes.

## Conventions

- Filenames carry the stage or the date; dated launch documents are records
  and are not edited after the fact — corrections land in a newer document.
- A procedure describes the approved way to perform an operation. If reality
  differs from the procedure, stop and record the difference; do not silently
  improvise around credentials, DNS or production data.
