import { handle, json, mutationPrincipal } from "@/server/http";
import { getDb } from "@/server/db";
import { HttpError } from "@/server/auth/guard";
import type { UserDoc } from "@/server/auth/service";

export const dynamic = "force-dynamic";

/** Saved bank ledger views live on the user document. */
export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const body = (await req.json()) as { name: string; filters: Record<string, unknown> };
    const db = await getDb();
    const view = { id: `VIEW-${Date.now()}`, name: body.name, filters: body.filters };
    await db.collection<UserDoc>("users").updateOne({ _id: p.userId }, { $push: { bankViews: view } as never });
    return json({ view }, 201);
  });
}

export async function DELETE(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const id = new URL(req.url).searchParams.get("id");
    if (!id) throw new HttpError(400, "View id is required.");
    const db = await getDb();
    await db.collection<UserDoc>("users").updateOne({ _id: p.userId }, { $pull: { bankViews: { id } } as never });
    return json({ ok: true });
  });
}
