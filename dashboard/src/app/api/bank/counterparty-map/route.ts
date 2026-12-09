import { handle, json, fullPrincipal, mutationPrincipal } from "@/server/http";
import { requireCapability } from "@/server/auth/guard";
import { getDb } from "@/server/db";
import { appendAudit } from "@/server/audit";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    requireCapability(p, "bank_view");
    const db = await getDb();
    const docs = await db.collection("employee_counterparty_map").find({}).toArray();
    return json({ map: docs.map((d) => ({ employeeId: d.employeeId as string, counterpartyId: d.counterpartyId as string, counterpartyAccountId: (d.counterpartyAccountId as string) ?? undefined })) });
  });
}

export async function PUT(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    requireCapability(p, "bank_manage");
    const body = (await req.json()) as { employeeId: string; counterpartyId: string; counterpartyAccountId?: string };
    const db = await getDb();
    await db.collection("employee_counterparty_map").replaceOne(
      { employeeId: body.employeeId },
      { employeeId: body.employeeId, counterpartyId: body.counterpartyId, counterpartyAccountId: body.counterpartyAccountId ?? null, verifiedAt: new Date(), verifiedBy: p.userId },
      { upsert: true },
    );
    await appendAudit({ actorUserId: p.userId, actorLabel: p.displayName, action: "BANK_COUNTERPARTY_MAPPED", entityType: "employee", entityId: body.employeeId, detail: `${body.employeeId} mapped to Revolut counterparty ${body.counterpartyId} by ${p.displayName}.`, ip: p.session.ip });
    return json({ ok: true });
  });
}
