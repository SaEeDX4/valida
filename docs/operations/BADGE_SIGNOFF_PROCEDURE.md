# Built by Valida badge — sign-off procedure

| | |
| --- | --- |
| Status | **CURRENT — version 1.0.** This is the operating procedure by which a product earns, keeps, and can lose the Built by Valida badge. It produces exactly the sign-off record the published standard renders |
| Owner | Valida's security function |
| Applies to | Every product proposed for, or carrying, the Built by Valida badge |
| Governing | The published standard — *How we build*, version 1.0, December 2026 (`frontend/src/pages/HowWeBuildPage.content.js`); the badge wording of record (`HOW_WE_BUILD` in `frontend/src/pages/ProductsPage.content.js`); the record conventions of [`docs/review/`](../review/README.md); the audit-gate policy (`ops/ci/audit-policy.json`) for exceptions |

The published standard is the public statement of what the badge means. This
document is the internal procedure that makes the statement true: who does
what, what evidence is required, how the decision is recorded, and what
happens when a badged product stops meeting the standard. Where this
procedure and the published standard ever disagree, the disagreement is
recorded and corrected in the next version of whichever is wrong — it is
never resolved silently (see §8). Per the documentation conventions of this
repository, a document describes behaviour and is never evidence that the
behaviour happened; the evidence is the artefacts named in §3 and the
records filed under §4.

## 1. Purpose and scope

1.1. The Built by Valida badge is Valida's own mark. It certifies three
things about a product, in the published wording:

- it was built under Valida's secure development lifecycle;
- its vulnerabilities are handled under Valida's own process;
- its privacy copy is held to Valida's standard of honesty — stated from
  the product's own notice, never embellished.

1.2. The badge certifies the **build standard, not a product category**. It
can cover any product Valida builds — a security product or a product that
is not one. It never makes a product a security product, it is not a
third-party certification, and it is not a promise that a product has no
vulnerabilities. A proposal that needs any of those claims to make sense is
refused at intake (§4.4).

1.3. The badge is earned at sign-off, not assigned in advance. A product in
development never carries it. A product is listed on the website only when
it can be described truthfully, with its data practices stated on its own
page in the fixed summary format (§3, item E-6).

1.4. This procedure covers: proposal, evidence, decision, recording,
publication, re-attestation, suspension and withdrawal. It does not cover
the audit-exception decision itself, which is governed by the audit-gate
policy and its owner records (§7 states only how exceptions interact with
sign-off).

## 2. Roles

| Role | Who | Responsibility |
| --- | --- | --- |
| Proposer | The product's owner or builder | Raises the proposal, assembles the evidence pack (§3), corrects what review finds |
| Reviewer | Valida's security function | Checks the evidence pack item by item against the published standard; records gaps |
| Sign-off | Valida's security function | Grants, grants with recorded conditions, or refuses (§4). The published record names the function; the internal record names the individual who signed |
| Owner | Valida's owner, as in the audit-gate records | Approves audit exceptions (§7). The owner does not sign products off; sign-off sits with the security function, as the published wording states |

2.1. The proposer and the sign-off must not be the same individual acting
alone: where the security function built the product, the review is
performed and recorded as the function's own review of its own work, and is
described that way — never as independent or external.

2.2. Every step produces a dated artefact. A step that produced no artefact
has not happened.

## 3. The evidence pack

The proposer assembles the pack before review is requested. Each item is a
checkable artefact — a run, a file, a record, a dated check — not a
statement of intent. The reviewer verifies each item against its source;
an item that cannot be verified is a gap, and a gap blocks sign-off unless
it is carried as a recorded condition under §4.1.

| # | Item | The artefact |
| --- | --- | --- |
| E-1 | **Full CI suite green** | The CI run for the exact commit proposed for release, all checks green — for a product in this repository, the nine checks the standard names (unit, database, end-to-end and audit suites among them), with the commit SHA and the run reference recorded. A change merges only when all nine are green; the pack shows the run that proves it for this commit |
| E-2 | **Audit-gate state** | The dependency audit output for the same commit: `PASS`, or `PASS WITH APPROVED EXCEPTION` with every exception it relies on listed (see E-3). The gate fails the build at High severity or above; any other state is a refusal ground |
| E-3 | **Exception register extract** | Every live audit exception touching the product: advisory, package, exact scope, the owner record that approved it, and its expiry — or a nil return stating there are none. An expired, unscoped or unrecorded exception is a refusal ground (§7) |
| E-4 | **Lifecycle conformance** | A mapping of the product to the standard's five stages (Design, Build, Verify, Release, Operate) with an artefact pointer for each claim the stage makes — for example: least-privilege database roles defined in the repository, granted per collection and per action; configuration that fails closed; no secrets in the repository (deployment configuration declares variable names only); hostile-file handling where the product accepts uploads; the deploy-and-verify checklist record showing the release the badge will cover was verified live in production, route by route |
| E-5 | **Vulnerability-handling state** | The product's findings register: every known finding with its severity and state, each shown inside the published process (recorded, prioritised, fixed first where a fix exists, excepted only under governance, closed only when deployed and verified) — or a nil return. A high-severity finding open outside that process is a refusal ground |
| E-6 | **Privacy pack** | (a) The product's own published privacy notice: its address and the date it was checked. (b) The product page's privacy & security summary in the fixed format — the same six facts, in the same order, on every product page: **Collects / Where it is processed / How it is protected / Payments / Your control / What we never do**. (c) The claim-by-claim consistency check of the summary against the notice, recorded: the summary is written from the notice including its silences — where the notice makes no claim, the summary makes none — and the notice governs where the two differ |
| E-7 | **Listing pack** | The product record exactly as it will appear (name, group, status, description, category line): the product exists and its status is accurate; the group is correct — a security product under its own group, a non-security product under *More from Valida* with its category stated plainly; its data practices are stated on its own page (E-6); any product image is a real capture of the live product or the product's mark — never a mock-up, stock or generated image |
| E-8 | **Standard version** | The version of the published standard the product is assessed against. Sign-off is always against the version current at the sign-off date; the version is named in the record (§4.5) |
| E-9 | **Limits check** | A confirmation, item by item, that nothing in the listing, the record or the product's own pages claims what the standard's limits section disclaims: no third-party certification or external audit, no promise of a vulnerability-free product, no security-product framing for a product that is not one, and no statement of a practice the limits list currently records as not yet true |

3.1. The pack is kept with the sign-off record (§4.3). Artefacts that live
elsewhere (CI runs, audit output) are referenced by commit SHA and location,
not copied.

## 4. Decision and recording

4.1. The reviewer checks the pack against §3 and the published standard,
and puts one of three outcomes to the sign-off:

- **Granted** — every item verified, no conditions.
- **Granted with recorded conditions** — every certifying item verified,
  with dated obligations outstanding that do not contradict the three
  certified statements (for example, a retrospective artefact to be filed
  by a stated date). Each condition names its obligation, its owner and
  its date, and is written into the record. A condition whose date passes
  unmet is a re-attestation trigger (§5.2) and grounds for suspension
  (§6) until it is met or the badge is withdrawn.
- **Refused** — one or more refusal grounds: a red gate (E-1, E-2), an
  expired, unscoped or unrecorded exception (E-3), a high-severity finding
  outside the published process (E-5), a privacy summary that contradicts
  or embellishes the product's notice (E-6), a listing that cannot be
  stated truthfully (E-7), or a claim the limits section disclaims (E-9).
  The reasons are recorded. A refused product may be proposed again when
  the blocking items have closed; the new proposal is a new pack and a new
  record.

4.2. **A sign-off that is not recorded has not happened** (the standard's
own rule). The decision — granted, conditional or refused — is recorded on
the day it is made.

4.3. The record of a sign-off is an owner record in `docs/review/`, named
`OWNER_RECORD_<date>-<seq>_BADGE_SIGNOFF_<PRODUCT>.md`, following that
directory's conventions: records are never edited after the fact (a later
status is a new record that supersedes or amends), and decision,
publication, merge and deployment are recorded as separate states.

4.4. The internal record contains: the decision and its date; the
individual who signed for the security function; the evidence-pack
references (item by item, with the commit SHA the pack was verified
against); the conditions, if any, with owners and dates; the refusal
reasons, if refused; the version of this procedure used; and the published
record (§4.5) verbatim.

4.5. **The published record.** On a grant, the product's sign-off is
published in exactly the format the standard renders — five rows, no more,
no fewer:

| | |
| --- | --- |
| Product | \<the product's name\> |
| Group | \<its listing group, with its category stated plainly — for example: *More from Valida — an interview-preparation platform, not a security product*\> |
| Standard | How we build, version \<the version signed against\> |
| Signed off by | Valida's security function |
| Date | \<month and year of the decision\> |

4.6. **Publication is one release.** The product's listing (its badge and
its page) and the standard page's sign-off section change in the same
release: a badge visible anywhere while the record is absent — or a record
published for a product whose listing does not carry it — is a defect in
that release. Publication follows the standard's release rule: it counts
as shipped when the release is deployed and the live pages are verified,
not when it merges.

## 5. Keeping the badge: re-attestation

5.1. **Cadence.** Every badged product is re-attested at least every
12 months from its sign-off date, whether or not a trigger (§5.2) has
occurred. Re-attestation is §3 and §4 run again at proportionate depth:
the full pack is refreshed, the decision is recorded in a new owner record,
and the published record's date is updated only if the sign-off is renewed.

5.2. **Triggers.** A re-attestation is opened as soon as any of these is
known, without waiting for the cadence:

- a material change to the product — what data it collects or processes,
  the providers it sends data to, its trust boundaries, or a new module or
  user-facing surface;
- a change to the gates themselves — a check added or removed, the audit
  threshold changed, or the exception rules changed;
- an audit exception taken that touches the product (§7);
- a vulnerability in the product handled outside the published process —
  shelved, unrecorded, or closed without deployment and verification;
- a change to the product's privacy notice that alters any of the six
  facts in its summary (E-6);
- a recorded condition passing its date unmet (§4.1);
- a new version of the published standard. Until re-attestation against
  it, the product's record continues to name the version it was signed
  against — the record is never silently re-pointed at a newer standard.

5.3. A re-attestation ends in one of the §4.1 outcomes, recorded the same
way. A refusal at re-attestation is a withdrawal (§6.2).

## 6. Suspension and withdrawal

6.1. **Suspension.** The security function suspends a badge immediately on
evidence that the standard is not being met — for example a high-severity
finding shelved, an exception expired with the product still exposed, or a
privacy statement found to contradict the product's notice. Suspension is
recorded in a new owner record the day it is decided, stating the evidence
and what would lift it.

6.2. **Withdrawal.** A badge is withdrawn when a suspension is not lifted,
when re-attestation refuses, or when the product stops meeting the
standard and remediation is declined or fails. Withdrawal is recorded the
same way.

6.3. **The public pages change in the same release.** On suspension or
withdrawal: the product's listing loses the badge, its page states the new
status and the date it took effect — in the standard's words, *its listing
changes to say so* — and the standard page's sign-off record for the
product is updated in the same release. A badge is never removed silently,
and a withdrawn badge is never left described as in force.

6.4. **Reinstatement** is a fresh sign-off under §§3–4, with a new pack and
a new record. The earlier records stand unedited; the new record references
the suspension or withdrawal it follows.

## 7. Exceptions: how a live audit exception appears in a record

7.1. The mechanism, as published: an exception is available only where no
fix exists; it must be owner-approved and exactly scoped; it expires within
30 days; carrying it further takes a fresh, recorded decision. The gate
machinery is `ops/ci/audit-gate.mjs` with `ops/ci/audit-policy.json`; each
exception's approval is an owner record in `docs/review/`.

7.2. **Internally, the exception is named.** A sign-off or re-attestation
record for a product touched by a live exception names it in full:
advisory, package, exact scope, affected assets (including whether the
affected code reaches the runtime or the shipped bundle), the approving
owner record, and the expiry. The evidence pack carries this at E-3 and
the audit output at E-2 shows the gate's `PASS WITH APPROVED EXCEPTION`
state naming the advisory and its period.

7.3. **Publicly, the package is not named while the exception is live.**
The published record (§4.5) has no field for exceptions, and neither the
product's page nor the standard names the excepted package: the standard
describes the mechanism and its limits, and the disclosure decision sits
with the security function. Nothing public may state or imply that no
exception exists while one is live.

7.4. A live, in-scope, unexpired exception with an owner record does not
by itself block sign-off — the standard provides for governed exceptions,
and the record states it under §7.2. An exception that is expired,
out of scope, or missing its owner record blocks sign-off absolutely; in
practice the gate is red in all three cases, so E-2 already refuses.

7.5. **Worked state, December 2026.** The exception currently live in this
repository is GHSA-fc5q-39xc-vjpf (`picomatch` 4.0.7), approved by owner
record `OWNER_RECORD_2026-12-02-01_AUDIT_EXCEPTION_RENEWAL.md`, period
2026-12-02T07:59:00Z to 2027-01-01T07:59:00Z, scoped to development and
build tooling only — not in the API runtime, not in the browser bundle. It
is recorded here as §7.2 requires an internal record to name it; no public
page names it, per §7.3. Its clearance, when a patched release appears,
follows the removal procedure in that owner record, and the clearance is
itself recorded in a new owner record.

## 8. This document: versioning and maintenance

8.1. This procedure is versioned the way the published standard versions
itself: a version line, a change log, and a maintenance rule.

> Built by Valida badge sign-off procedure — version 1.0, December 2026.

| Version | Date | Note |
| --- | --- | --- |
| 1.0 | December 2026 | First publication of the procedure. Includes the transition provision for the one sign-off that predates it (§9) |

8.2. Maintenance rule, mirroring the standard's colophon: the statements in
this procedure are re-verified whenever it is updated; anything that stops
being true is corrected in a new version, and every change is recorded in
the change log above. A change to this procedure does not alter records
made under an earlier version — each sign-off record names the procedure
version it was made under (§4.4).

8.3. If this procedure and the published standard disagree, the standard
governs what the public is told, the disagreement is recorded, and the next
version of the document that is wrong corrects it.

## 9. Transition: the sign-off that predates this procedure

9.1. One product carries the badge today: **Eagergo**, signed off in
December 2026 against *How we build* version 1.0, before this procedure
existed. Its published record stands on the standard page in the §4.5
format, and its privacy & security summary was checked against its
published notice on 6 December 2026.

9.2. That sign-off **stands**: it was made by the security function and
published, and this procedure does not invalidate it retrospectively. But
no evidence pack and no internal sign-off record were filed for it — none
could have been, under a procedure that did not yet exist — and §4.2 does
not permit that gap to pass unrecorded.

9.3. It is therefore carried as a **recorded condition** on the existing
sign-off, under §4.1: a retrospective evidence pack (§3) and internal
record (§4) for Eagergo are to be filed at its first re-attestation under
this procedure, and that re-attestation is to be opened no later than
December 2027 — 12 months from sign-off, per §5.1 — or at the first §5.2
trigger, whichever is earlier. Until the record is filed, this section is
the record of the condition.
