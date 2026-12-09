import { handle, json, pendingPrincipal, issueCsrfToken } from "@/server/http";

export const dynamic = "force-dynamic";

/** Synchroniser token bound to the session (PRODUCTION-SPEC §4.4). Works
 *  for MFA-pending sessions too, so the MFA endpoints can be CSRF-checked. */
export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await pendingPrincipal(req, false);
    const token = await issueCsrfToken(p);
    return json({ csrfToken: token });
  });
}
