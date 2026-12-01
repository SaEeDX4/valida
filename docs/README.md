# Valida documentation

Repository documentation. A document describes behaviour; it is never
evidence that the behaviour works — evidence lives in [`qa/`](qa) and in test
runs. Where a document and the running system disagree, the system and the
newest decision record win.

## Index

| Area | What it holds |
| --- | --- |
| [`architecture/`](architecture) | Design proposals and technical designs (email backup, automated-message copy, recipient suppression, acknowledgement budget). Proposals are designs, not shipped behaviour, until a decision record accepts them. |
| [`operations/`](operations) | Launch records, runbooks and operating procedures — see [`operations/README.md`](operations/README.md). |
| [`review/`](review) | The owner decision and acceptance ledger — see [`review/README.md`](review/README.md). |
| [`qa/`](qa) | The QA evidence archive — see [`qa/README.md`](qa/README.md). |
| [`brand/`](brand) | Brand assets in document form: the social-card preview and its render tooling ([`brand/social-card-preview/`](brand/social-card-preview)). |
| [`design/`](design) | Design specifications and copy proposals (email concept spec, email copy proposal, concept assets). |
| [`privacy/`](privacy) | Privacy and legal working documents: the C4 privacy/legal check and the personal-data inventory. |
| [`recruitment/`](recruitment) | Recruitment contracts and trace documents (eligible-work-countries contract; E3–E6 trace and eligibility gaps). |
| [`seo/`](seo) | The C4 SEO implementation record: how the public routes reach crawlers. |

At this level: [`A6_WINDOWS_QA_MATRIX.md`](A6_WINDOWS_QA_MATRIX.md) — the
browser, device, screen-reader, zoom, reduced-motion and Lighthouse checks
that automated tests cannot perform.

## Launch records — which document governs

- [`operations/LAUNCH_REQUEST_2026-11-22.md`](operations/LAUNCH_REQUEST_2026-11-22.md)
  is the governing launch record: it supersedes §§3–5 of
  [`operations/COMPLETE_LAUNCH_REQUEST_2026-11-21.md`](operations/COMPLETE_LAUNCH_REQUEST_2026-11-21.md).
- [`operations/LAUNCH_READINESS_2026-11-20.md`](operations/LAUNCH_READINESS_2026-11-20.md)
  is the earlier readiness record the launch was prepared from; it is kept
  for history and itself marks its next-step section as superseded.

## Key documents

| Document | Purpose |
| --- | --- |
| [`seo/C4_SEO_IMPLEMENTATION.md`](seo/C4_SEO_IMPLEMENTATION.md) | How the public routes reach crawlers: configuration, statuses, heads, JobPosting mapping, sitemap and robots |
| [`privacy/C4_PRIVACY_LEGAL_CHECK.md`](privacy/C4_PRIVACY_LEGAL_CHECK.md) | The Privacy Notice and Legal page compared with the implemented system, claim by claim |
| [`privacy/DATA_INVENTORY.md`](privacy/DATA_INVENTORY.md) | Personal-data and provider inventory; undecided production inputs are marked AWAITING INPUT |
| [`recruitment/ELIGIBLE_WORK_COUNTRIES_CONTRACT.md`](recruitment/ELIGIBLE_WORK_COUNTRIES_CONTRACT.md) | The contract for the per-Job eligible-work-countries field, from provisioning to the API and Job Detail |
| [`operations/C6_RUNBOOK_ROLLBACK.md`](operations/C6_RUNBOOK_ROLLBACK.md) | Rollback runbook (with the failure-handling and first-hosted-run runbooks alongside it in `operations/`) |
