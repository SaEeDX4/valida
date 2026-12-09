import { handle, json, fullPrincipal, mutationPrincipal } from "@/server/http";
import { HttpError, requireCapability } from "@/server/auth/guard";
import { getBankSnapshot, setTxCategory } from "@/server/repo/bank";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    requireCapability(p, "bank_view");
    const { id } = await params;
    const snapshot = await getBankSnapshot();
    const tx = snapshot.transactions.find((t) => t.id === id);
    if (!tx) throw new HttpError(404, "Transaction not found.");
    return json({ transaction: tx });
  });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const { id } = await params;
    const body = (await req.json()) as { category?: string };
    if (!body.category) throw new HttpError(400, "Category is required.");
    await setTxCategory(p, id, body.category);
    return json({ ok: true });
  });
}
