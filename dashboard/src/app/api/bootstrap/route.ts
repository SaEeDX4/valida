import { handle, json, fullPrincipal } from "@/server/http";
import { buildBootstrap } from "@/server/repo/bootstrap";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    return json(await buildBootstrap(p));
  });
}
