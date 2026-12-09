import { handle, json, fullPrincipal, mutationPrincipal } from "@/server/http";
import { requireCapability } from "@/server/auth/guard";
import { getDb } from "@/server/db";
import { appendAudit } from "@/server/audit";
import { FILING_COMPANY } from "@/lib/filings";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    await fullPrincipal(req);
    const db = await getDb();
    const doc = await db.collection("settings").findOne({ _id: "company" as never });
    return json({ company: doc ? { name: doc.name as string, code: doc.code as string } : { ...FILING_COMPANY } });
  });
}

export async function PUT(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    requireCapability(p, "users_admin");
    const body = (await req.json()) as { name: string; code: string };
    const db = await getDb();
    await db.collection("settings").replaceOne({ _id: "company" as never }, { name: body.name, code: body.code }, { upsert: true });
    await appendAudit({ actorUserId: p.userId, actorLabel: p.displayName, action: "SETTINGS_CHANGED", entityType: "settings", entityId: "company", detail: `Company settings updated by ${p.displayName} (registration code set).`, ip: p.session.ip });
    return json({ ok: true });
  });
}
