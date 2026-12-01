# scripts/

This directory is retained as a pointer. It holds no operational scripts.

The operational scripts live with the packages that own them:

| Location | What lives there |
| --- | --- |
| `backend/scripts/` | The backend operator commands: Job provisioning, database index check/apply, identity, backup and restore, notifications, storage reconciliation, monitoring test events and the stage verification scripts (`verify-b2` … `verify-b7`). They are run through the `npm` scripts in `backend/package.json` (for example `npm run db:indexes:check`). |
| `frontend/scripts/` | Build-time frontend tooling: the production quality-budget gate (`check-quality-budgets.mjs`, run as `npm run verify:budgets`) and the monitoring test-event helper. |
| `ops/` | Operations tooling that is not part of either package: the CI audit gate (`ops/ci/`), the read-only review-host checker (`ops/review-host/`) and the résumé scanner image (`ops/scanner/`). |

## Rule

Scripts must not become an uncontrolled shadow Admin system
(`07_TECHNICAL_ARCHITECTURE.md` section 13). Anything that changes operational
state must validate its input and respect the same business rules as the API.
