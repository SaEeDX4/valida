import { handle, json, fullPrincipal } from "@/server/http";
import { requireCapability } from "@/server/auth/guard";
import { getBankSnapshot } from "@/server/repo/bank";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    requireCapability(p, "bank_view");
    const snapshot = await getBankSnapshot();
    return json({ connection: snapshot.connection, accounts: snapshot.accounts, counterparties: snapshot.counterparties });
  });
}
