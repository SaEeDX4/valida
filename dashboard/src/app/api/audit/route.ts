import { handle, json, fullPrincipal } from "@/server/http";
import { requireCapability } from "@/server/auth/guard";
import { getDb } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    requireCapability(p, "audit_view");
    const db = await getDb();
    const docs = await db.collection("audit_log").find({}).sort({ seq: 1 }).limit(1000).toArray();
    return json({
      entries: docs.map((a) => ({
        id: a.seq as number, ts: (a.at as Date).toISOString(), actor: a.actorLabel as string,
        action: a.action as string, detail: a.detail as string,
      })),
    });
  });
}
