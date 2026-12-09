import { handle, json, fullPrincipal } from "@/server/http";
import { getDb } from "@/server/db";

export const dynamic = "force-dynamic";

/** The signed-in user's own devices/sessions (PRODUCTION-SPEC §4.4). */
export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    const db = await getDb();
    const docs = await db.collection("sessions").find({ userId: p.userId }).sort({ lastSeenAt: -1 }).toArray();
    const currentHash = p.session.tokenHash;
    return json({
      sessions: docs.map((s) => ({
        id: s.tokenHash as string,
        deviceLabel: s.deviceLabel as string,
        ip: s.ip as string,
        createdAt: (s.createdAt as Date).toISOString(),
        lastSeenAt: (s.lastSeenAt as Date).toISOString(),
        expiresAt: (s.expiresAt as Date).toISOString(),
        revoked: Boolean(s.revokedAt),
        current: (s.tokenHash as string) === currentHash,
      })),
    });
  });
}
