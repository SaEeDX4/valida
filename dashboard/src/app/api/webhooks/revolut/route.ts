import { getDb } from "@/server/db";
import { handleRevolutWebhook } from "@/server/revolut/webhook";

export const dynamic = "force-dynamic";

/** Revolut webhook receiver — no session, no CSRF; the HMAC signature is
 *  the authentication (PRODUCTION-SPEC §7.3). Raw body is read verbatim. */
export async function POST(req: Request): Promise<Response> {
  const rawBody = await req.text();
  const db = await getDb();
  const outcome = await handleRevolutWebhook(db, rawBody, {
    signature: req.headers.get("revolut-signature"),
    timestamp: req.headers.get("revolut-request-timestamp"),
  });
  return Response.json({ ok: outcome.status === 200, duplicate: outcome.duplicate ?? false }, { status: outcome.status });
}
