import { handle, json, fullPrincipal } from "@/server/http";
import { requireCapability } from "@/server/auth/guard";
import { getDb } from "@/server/db";
import { getBankSnapshot } from "@/server/repo/bank";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    requireCapability(p, "bank_view");
    const url = new URL(req.url);
    const snapshot = await getBankSnapshot();
    let txs = snapshot.transactions;
    const accountId = url.searchParams.get("accountId");
    const type = url.searchParams.get("type");
    const state = url.searchParams.get("state");
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    if (accountId) txs = txs.filter((t) => t.legs.some((l) => l.accountId === accountId));
    if (type) txs = txs.filter((t) => t.type === type);
    if (state) txs = txs.filter((t) => t.state === state);
    if (from) txs = txs.filter((t) => t.createdAt.slice(0, 10) >= from);
    if (to) txs = txs.filter((t) => t.createdAt.slice(0, 10) <= to);
    void getDb;
    return json({ transactions: txs });
  });
}
