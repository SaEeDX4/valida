import { handle, json, mutationPrincipal } from "@/server/http";
import { setTxManualMatch } from "@/server/repo/bank";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const { id } = await params;
    const body = (await req.json()) as { reference?: string | null };
    await setTxManualMatch(p, id, body.reference ?? undefined);
    return json({ ok: true });
  });
}
