import { getDb } from "@/server/db";
import { isDemoMode } from "@/server/config";

export const dynamic = "force-dynamic";

/** Render health check — no auth, no data (PRODUCTION-SPEC §5.1). */
export async function GET(): Promise<Response> {
  if (isDemoMode()) return Response.json({ ok: true, mode: "demo" });
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    return Response.json({ ok: true, mode: "production", db: "up" });
  } catch {
    return Response.json({ ok: false, db: "down" }, { status: 503 });
  }
}
