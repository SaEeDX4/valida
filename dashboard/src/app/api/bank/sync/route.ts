import { handle, json, mutationPrincipal } from "@/server/http";
import { HttpError, requireCapability } from "@/server/auth/guard";
import { getDb } from "@/server/db";
import { revolutConfigFromEnv, RevolutClient } from "@/server/revolut/client";
import { syncFromRevolut } from "@/server/revolut/adapter";
import { getConnectionDoc } from "@/server/repo/bank";

export const dynamic = "force-dynamic";

/** Manual sync trigger (Finance+). With no key configured the connection
 *  is honestly not_connected — there is nothing to sync. */
export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    requireCapability(p, "bank_manage");
    const cfg = revolutConfigFromEnv();
    if (!cfg) throw new HttpError(409, "Bank is not connected: no Revolut API key is configured. See the go-live checklist.");
    const db = await getDb();
    const conn = await getConnectionDoc(db);
    if (conn.status === "auth_expired") throw new HttpError(409, "Authorisation expired — a new API key must be configured before sync can resume.");
    const result = await syncFromRevolut(db, new RevolutClient(cfg), "manual");
    return json({ ok: true, ...result });
  });
}
