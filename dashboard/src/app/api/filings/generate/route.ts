import { handle, json, mutationPrincipal } from "@/server/http";
import { generateFilings } from "@/server/repo/payroll";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const body = (await req.json()) as { runId?: string };
    const filings = await generateFilings(p, body.runId ?? "");
    return json({ filings }, 201);
  });
}
