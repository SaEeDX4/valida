import { handle, json, fullPrincipal } from "@/server/http";
import { requireCapability } from "@/server/auth/guard";
import { listFilings } from "@/server/repo/misc";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    requireCapability(p, "filings_write");
    return json({ filings: await listFilings() });
  });
}
