import { handle, json, mutationPrincipal } from "@/server/http";
import { getDb } from "@/server/db";
import type { UserDoc } from "@/server/auth/service";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const body = (await req.json()) as { ids: string[] };
    const db = await getDb();
    await db.collection<UserDoc>("users").updateOne({ _id: p.userId }, { $addToSet: { readNotificationIds: { $each: body.ids ?? [] } } as never });
    return json({ ok: true });
  });
}
