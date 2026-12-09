import { handle, json, fullPrincipal } from "@/server/http";
import { HttpError, requireCapability } from "@/server/auth/guard";
import { getBankSnapshot } from "@/server/repo/bank";
import { appendAudit } from "@/server/audit";

export const dynamic = "force-dynamic";

/** Unmasked bank details — decrypt-on-read, and the read is audited. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    requireCapability(p, "bank_view");
    const { id } = await params;
    const snapshot = await getBankSnapshot();
    const details = snapshot.details[id];
    if (!details) throw new HttpError(404, "No bank details for this account.");
    await appendAudit({ actorUserId: p.userId, actorLabel: p.displayName, action: "BANK_DETAILS_VIEWED", entityType: "bank_account", entityId: id, detail: `Bank details for account ${id} viewed by ${p.displayName}.`, ip: p.session.ip });
    return json({ details });
  });
}
