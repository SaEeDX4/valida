import { handle, json, mutationPrincipal } from "@/server/http";
import { setFilingStatus } from "@/server/repo/misc";
import type { FilingStatus } from "@/lib/filings";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const { id } = await params;
    const body = (await req.json()) as { status: FilingStatus; receiptNo?: string };
    const filing = await setFilingStatus(p, id, body.status, body.receiptNo);
    return json({ filing });
  });
}
