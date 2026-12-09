# Production Build Report — Valida Management Dashboard

**Scope:** Phases 1–3 of `PRODUCTION-SPEC.md` (task brief numbering), built and verified **locally only**. No GitHub push, no deployment, no Render/Atlas account changes were made — provisioning and shipping are the parent agent's steps. The Revolut production connection remains honestly **NOT CONNECTED**: real-mode support is built and tested; only management can create the key (checklist in §5.3).

**Verification summary (final build):**
- `npx tsc --noEmit` — clean.
- `npm run build` — passes (production mode).
- `npm test` — **82/82 green**: the pre-existing 59 golden tests (payroll engine, filings, bank logic, leave) pass **unmodified**, plus 23 new production tests.
- `node scripts/e2e-proof.mjs` — **15/15 checks pass** against the DB-backed production build (see §4).
- Screenshots of the new auth flows: `screenshots-prod/` (7 images, inspected by eye — see §6).

---

## 1. Phase 1 — Foundations (data layer + API + UI switch)

- **`src/server/` data layer** (inside the Next.js app, per spec §1): pooled MongoDB driver client (`db.ts`), Decimal128 money conversion at the storage boundary (`money.ts`), AES-256-GCM envelope field encryption (`fieldcrypto.ts`, format `v1:<keyId>:<iv>:<tag>:<ciphertext>`, IBAN/personal-code/TOTP-secret fields only, masked on read except audited detail views).
- **Migrations runner** (`migrations.ts`, migration `001_indexes`): every index from spec §3, including sessions/login-attempts TTLs, the webhook idempotency unique index `(webhookId, eventType, revolutObjectId, payloadHash)`, the audit `seq` unique index, and the payroll partial-unique period guard.
- **Seed command** (`npm run seed`, `scripts/seed.ts`): loads the current demo dataset (employees, locked November run + issued payslips, filings, leave, hash-chained audit entries) into the database via the same server code paths as real use. Bank cache is loaded **only** with `--with-bank`; by default the connection is left `not_connected`.
- **API route handlers** (`src/app/api/**`): the full route map of spec §5.1 — auth, admin invites/users, employees, payroll runs (create/calculate/adjustments/variance-note/approve/lock), payslips, filings (+ stored-XML download), leave, bank (status/accounts/details/transactions/match/reconciliation/sync/counterparty-map/views), the Revolut webhook receiver, audit, notifications, settings.
- **UI switched to the API**: `src/lib/store-api.tsx` implements the exact `StoreApi` surface the pages already used, backed by `/api/bootstrap` + mutations, with optimistic local application of the shared pure logic and server reconciliation after every mutation. The demo store remains available **only** behind the explicit `APP_MODE=demo` / `NEXT_PUBLIC_APP_MODE=demo` flag for local development.
- **Fail-closed boot**: `instrumentation.ts` → `instrumentation.node.ts` runs `assertProductionConfig()` — a production-mode process without `MONGODB_URI` or `FIELD_ENCRYPTION_KEY` refuses to serve; demo data is unreachable in production mode. `/api/health` pings the DB and returns a clean 503 when it is down.

## 2. Phase 2 — Real auth

- **Invite-only**: no registration route exists (`POST /api/auth/register` → 404, proven in E2E). Invites are created by a Super Admin in the UI (Settings → Users & access), by Finance for employee accounts only, or via the operator CLI (`npm run invite`, the break-glass path for the first Super Admin). Invite tokens are 32-byte random, stored SHA-256-hashed, 72 h, single-use.
- **Passwords**: Argon2id (64 MiB, t=3, p=4, 32-byte output), policy ≥ 12 chars + bundled common-password blocklist. Password change requires the current password **and** a fresh TOTP code, and revokes all other sessions.
- **Mandatory TOTP MFA**: enrolment is part of invite acceptance (QR + manual secret + 10 single-use recovery codes shown once); the account stays `invited` until enrolment completes. Secrets are envelope-encrypted at rest. RFC 6238 SHA-1, ±1 step, with `lastUsedStep` replay protection; recovery-code use is audited (`MFA_RECOVERY_USED`); max 5 MFA attempts per session per 5 min, then the session is destroyed.
- **Server sessions**: opaque 32-byte tokens, only SHA-256 hashes stored; cookie is host-only, HttpOnly, SameSite=Lax (name per §7 note 1); idle 30 min / absolute 12 h; rotation on every privilege transition (enrolment, MFA verify, password change); per-user device list with individual revoke (Settings → Devices & password) and admin revoke-all.
- **CSRF**: synchroniser tokens bound to the session (`GET /api/auth/csrf`, `x-csrf-token` on mutations, hash-compared server-side).
- **Rate limiting / lockout**: per-account lockout after 5 failed passwords in 15 min (15 → 30 → 60 min doubling), per-IP throttle 20 failures / 15 min, one generic error for every failure mode.
- **RBAC in three layers**: middleware presence gate → route guards (`requireCapability`) → principal-scoped repositories/bootstrap. An employee requesting another employee's record or payslip gets **403 and no audit entry is written** (blocked views are not audited, per spec). Four-eyes is enforced **in the data layer**: `approveRun` throws 403 when `run.createdBy === principal`, regardless of client.
- **UI**: the role-switcher login is replaced (production mode) by a real sign-in → MFA flow and an invite-acceptance flow, in the official Valida brand (`AuthShell`, real logo masters, brand tokens). The demo role switcher still exists in demo mode only.

## 3. Phase 3 — Real data

- Employees, payroll runs/lines, payslips, filings, leave requests, notifications, bank cache — all persisted in MongoDB; payroll figures are computed **server-side only** by the existing engine (`src/lib/payroll`), with money stored as Decimal128.
- **Figures-hash integrity**: every run stores `figuresHash` = SHA-256 over the canonical lines; approve and lock **recompute and compare** — a tampered stored line blocks approval (proven by test).
- **Payslips** are issued at lock (cross-border-unresolved employees get `heldReason` instead of figures — Saeed's payslip remains Held pending management's regime decision).
- **Filings** are generated only from locked runs, once per run, with the XML and its SHA-256 stored in the document; status moves one step at a time (Generated → Uploaded → Accepted) and acceptance requires the official receipt number.
- **Audit log**: append-only, hash-chained (`SHA-256(prevHash ‖ canonical(doc))`, gapless `seq` from a counters document); `verifyAuditChain()` detects tampering (proven by negative test).
- **Revolut real mode** (`src/server/revolut/`): API-key + Ed25519 signing client (accounts, bank-details, transactions, counterparties, failed-webhook-events), a sync adapter that preserves local categories/manual matches and flips the connection to `auth_expired` on 401 (retries stop), and the webhook receiver — raw-body HMAC-SHA256 verification (`v1.{timestamp}.{body}`, 5-minute tolerance, any matching `v1=` candidate), forgery → 401 + `BANK_WEBHOOK_REJECTED` audit, idempotent storage, async processing into the bank cache. The connection state machine (`not_connected / connected / stale / auth_expired / revoked / error`) renders **no figures** while not connected — the Bank page and the home KPIs show an honest "Not connected" state instead.
- **Signing verified against Revolut's official published demo vectors** (all three, in `signing.test.ts`). Note: the signed message carries the raw query string **without** a leading `?` — the vector tests caught an initial wrong assumption here before it could reach production.

## 4. End-to-end proof (`scripts/e2e-proof.mjs`)

Against a throwaway local mongod + the production build, all 15 checks pass:
health green → register route 404 → operator-CLI invite → accept + enrol MFA (Super Admin) → admin-API invite (Finance) → accept + enrol → both users complete password+MFA login → Finance creates run 2027-03 → **creator approve = 403 (four-eyes)** → MD approves → lock (payslips issued) → **app killed and restarted → same session still valid, run still locked, 4 payslips still present**.

New tests (23): auth flow (enrolment gating, TOTP replay rejection, recovery-code single use, lockout, session expiry/revocation), payroll persistence + four-eyes + figures-hash tamper detection, audit-chain verification + corruption negative test, DB-backed bank balance law (opening + Σ completed legs = balance, to the cent, on all 4 seeded accounts), webhook forgery/stale/tamper rejection + duplicate-delivery idempotency, Revolut signing vectors. Test DBs are throwaway databases on one locally spawned mongod (`src/server/global-setup.ts`); the connection string comes only from env at runtime — no credential is written anywhere in the repo.

## 5. Remaining go-live steps (exact)

### 5.1 Atlas (company org, account mbvalida@gmail.com)
1. Create project **`valida-dashboard`**; cluster **`valida-dashboard-prod`** — AWS **eu-central-1 (Frankfurt)**, **M10**, 3-node replica set, continuous backup / point-in-time on; snapshots retained 35 days + monthly 12 months.
2. Database **`valida_dashboard`** (staging: `valida_dashboard_staging` on the same cluster).
3. DB users: **`dash_app`** (readWrite on `valida_dashboard` only — its password goes only into Render's `MONGODB_URI`), `dash_migrator` (created for migration windows, deleted after), `dash_backup_check` (read-only, for restore drills).
4. Network access: Render egress ranges + a **temporary** operator /32 for migrations — never a standing `0.0.0.0/0`.
5. Keep the sealed offline copy of `FIELD_ENCRYPTION_KEY` with the designated holder (spec §10 recommends Shervin).

### 5.2 Render (existing `valida-dashboard` service — update in place)
Set these env vars (**names only** — values go into the Render dashboard, never into the repo):

| Variable | Notes |
|---|---|
| `MONGODB_URI` | Atlas SRV string for `dash_app` |
| `MONGODB_DB` | `valida_dashboard` |
| `FIELD_ENCRYPTION_KEY` | 32-byte base64; generate once, store sealed offline |
| `FIELD_ENCRYPTION_KEY_PREVIOUS` | only during key rotation |
| `APP_ENV` | `production` (do **not** set `APP_MODE=demo` / `NEXT_PUBLIC_APP_MODE=demo`) |
| `DASHBOARD_PUBLIC_URL` | `https://valida-dashboard.onrender.com` (or the custom domain if approved) |
| `SESSION_COOKIE_NAME` | optional override; default is correct for https |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `MAIL_FROM` | invite + notification mail; until set, invite links are surfaced in the admin UI instead of emailed |
| `BANK_MODE` | `production` once the Revolut key exists; before that the bank stays `not_connected` regardless |
| `REVOLUT_ENV` | `sandbox` first, then `production` |
| `REVOLUT_API_KEY` | read-only key (see §5.3) |
| `REVOLUT_SIGNING_PRIVATE_KEY` | fresh Ed25519 private key for production (PEM, `\n`-escaped) |
| `REVOLUT_WEBHOOK_SECRET` | from the webhook registration |
| `REVOLUT_EGRESS_PROXY` | optional Phase-5 static-egress proxy |
| `AUDIT_ANCHOR_URL` | optional external audit-chain anchor |

Then: deploy the production build (parent handles the push/deploy), run `npm run seed` **only if** management wants the demo dataset as the starting content (otherwise start empty and enter real data — Phase 3 cut-over), create the first Super Admin with `npm run invite -- --email <md> --name <name> --role "Super Admin"` against Atlas, and complete one restore drill before declaring go-live.

### 5.3 Revolut (management actions — spec §7.7)
1. Confirm plan **Grow or higher**; an admin with *Manage Integrations + Manage API + View Business* performs the setup.
2. Written confirmation of the read-only (Mode-A) scope: **Accounts / Transactions / Counterparties = Read; Webhooks = Read+Write; everything else = None.** The system structurally cannot move money.
3. Sandbox first: create the sandbox key, run a full sync + one reconciliation, verify balances against the Revolut app (two people: Laura + Shervin).
4. Production: fresh Ed25519 pair (separate from sandbox), key named `valida-dashboard-prod`, 12-month expiry recorded (the console warns at 30/14/7 days), key + private key stored only as Render secrets — never in email, chat, or this repo.
5. Register the webhook (`TransactionCreated`, `TransactionStateChanged`) pointing at `/api/webhooks/revolut`; put its secret in `REVOLUT_WEBHOOK_SECRET`.
6. Note: Render has no static egress IPs — launch decision per spec is to rely on key + signing + read-only scope; **no IP allowlist claim is made**. `REVOLUT_EGRESS_PROXY` is honoured from day one if management later wants a fixed egress.

### 5.4 Still owner/management decisions (from spec §10)
Revolut admin holder; written Mode-A confirmation; custom domain (`console.cybervalida.com` recommended); Saeed's cross-border tax/social-security regime (his payslip stays Held until decided); authorised VMI/Sodra signatory; second Super Admin; pentest budget/booking; audit anchor channel; `MAIL_FROM` identity.

## 6. Screenshots (`screenshots-prod/`, all inspected by eye)

`01-login-desktop`, `02-login-mobile` — real sign-in form, brand-correct. `03-accept-invite-desktop` — set-password step. `04-mfa-enrol-desktop` — QR + manual secret + recovery codes. `05-home-after-login-desktop` — signed-in home on server data; bank honestly "Not connected" (no invented figures, no "demo data" labels in production mode). `06-mfa-verify-desktop`, `07-mfa-verify-mobile` — TOTP/recovery entry. No visual defects found after fixes.

## 7. Honest gaps and deviations

1. **Cookie name over plain http**: browsers reject `__Host-` cookies without `Secure`, so local http development uses the same host-only cookie under the unprefixed name `valida_session`; https production always uses `__Host-valida_session` per spec. (Found by browser testing — raw HTTP clients do not enforce this.)
2. **Middleware** is a cookie-presence gate only; authoritative session/RBAC validation happens in the route handlers and bootstrap on every request (Next.js middleware runs on the Edge runtime and cannot reach the DB layer). The spec's three-layer intent is preserved; layer 1 is thinner than drawn.
3. **Filing XML** is generated and stored with its hash, but **XSD validation against the official VMI/Sodra schemas remains open** (carried over from v2; spec Phase 5). Do not submit generated files until that validation passes.
4. **Revolut sandbox was not exercised against Revolut's real sandbox** — no sandbox key exists yet (management action). Coverage is: official signing vectors, fixture-shaped payloads through the adapter/webhook, and the DB balance law. The first sandbox sync is step §5.3.3.
5. **SMTP**: until the SMTP env vars are set, invitation emails are not sent; the one-time acceptance link is shown in the admin UI / CLI output instead. The system never claims an email was sent when it was not.
6. **Home "funding" indicators** are suppressed while the bank is not connected (they would otherwise compute against a zero balance); the payroll funding check becomes meaningful only after the first real sync.
7. **Demo mode** still exists behind the explicit env flag for local development; it is unreachable in a production-configured process (boot assertion + the flag is never set on the Render service).
8. Operational note for whoever runs the E2E script: child processes are spawned asynchronously on purpose — a synchronous spawn freezes the event loop, the mongod log pipe fills, and the database deadlocks (this cost one debugging cycle; the script now documents why).
