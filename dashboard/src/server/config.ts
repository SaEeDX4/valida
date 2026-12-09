/**
 * Server configuration & the production fail-closed boot assertion
 * (PRODUCTION-SPEC §7.6/§8). Demo data is reachable ONLY when APP_MODE=demo
 * is set explicitly; every other mode is production-shaped and refuses to
 * boot without a database.
 */

export type AppMode = "demo" | "production";

export function appMode(): AppMode {
  const m = (process.env.APP_MODE ?? process.env.NEXT_PUBLIC_APP_MODE ?? "production").toLowerCase();
  return m === "demo" ? "demo" : "production";
}

export function isDemoMode(): boolean {
  return appMode() === "demo";
}

export function mongodbUri(): string | null {
  return process.env.MONGODB_URI?.trim() || null;
}

export function dbName(): string {
  return process.env.MONGODB_DB?.trim() || "valida_dashboard";
}

/** Throws when production mode is requested without the infrastructure the
 *  spec requires. Called from instrumentation (boot) and from the DB layer. */
export function assertProductionConfig(): void {
  if (isDemoMode()) return;
  if (!mongodbUri()) {
    throw new Error(
      "FATAL: production mode requires MONGODB_URI. Demo data is not reachable in production mode " +
        "(set APP_MODE=demo explicitly for local demo development only).",
    );
  }
  if (!process.env.FIELD_ENCRYPTION_KEY) {
    throw new Error("FATAL: production mode requires FIELD_ENCRYPTION_KEY (see PRODUCTION-SPEC §6.2/§8).");
  }
}

export function publicUrl(): string {
  return (process.env.DASHBOARD_PUBLIC_URL ?? "http://localhost:3100").replace(/\/$/, "");
}

export function sessionCookieName(): string {
  const override = process.env.SESSION_COOKIE_NAME?.trim();
  if (override) return override;
  // Browsers reject __Host- cookies without the Secure attribute, so over
  // plain http (local development only) the same host-only cookie uses
  // the unprefixed name. Production (https) always gets __Host-.
  return publicUrl().startsWith("http://") ? "valida_session" : "__Host-valida_session";
}

/** Secure attribute follows the public URL scheme: real deployments are
 *  HTTPS; a local http:// proof run must not set Secure or the browser
 *  would never send the cookie back. */
export function cookieSecure(): boolean {
  return publicUrl().startsWith("https://");
}

export type BankMode = "demo" | "sandbox" | "production";
export function bankMode(): BankMode {
  const m = (process.env.BANK_MODE ?? "").toLowerCase();
  if (m === "sandbox" || m === "production") return m;
  return "demo";
}
