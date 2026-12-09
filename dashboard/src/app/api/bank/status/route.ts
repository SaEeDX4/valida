import { handle, json, fullPrincipal } from "@/server/http";
import { requireCapability } from "@/server/auth/guard";
import { getConnectionDoc } from "@/server/repo/bank";
import { bankMode } from "@/server/config";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    requireCapability(p, "bank_view");
    const conn = await getConnectionDoc();
    return json({
      bankMode: bankMode(),
      status: conn.status,
      environment: conn.environment,
      keyName: conn.keyName,
      keyExpiresAt: conn.keyExpiresAt?.toISOString() ?? null,
      lastSyncAt: conn.lastSyncAt?.toISOString() ?? null,
      lastWebhookAt: conn.lastWebhookAt?.toISOString() ?? null,
      lastError: conn.lastError ? { at: conn.lastError.at.toISOString(), code: conn.lastError.code, message: conn.lastError.message } : null,
    });
  });
}
