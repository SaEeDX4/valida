/**
 * Node-runtime boot (imported only when NEXT_RUNTIME === "nodejs"):
 * the production fail-closed assertion (PRODUCTION-SPEC §7.6) and a
 * best-effort migrations pass. If the assertion fails, the process does
 * not serve a half-configured production build.
 */

import { assertProductionConfig, isDemoMode } from "./server/config";
import { runMigrations } from "./server/migrations";

export async function registerNode(): Promise<void> {
  assertProductionConfig();
  if (isDemoMode()) return;
  try {
    await runMigrations();
  } catch (e) {
    // DB unreachable at boot: /api/health reports 503; migrations are
    // re-run by the seed command and on the next boot.
    console.error("Migrations at boot failed (will retry on next boot):", e instanceof Error ? e.message : e);
  }
}
