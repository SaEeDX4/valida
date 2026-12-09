import { handle, fullPrincipal } from "@/server/http";
import { getDb } from "@/server/db";
import { HttpError, requireCapability } from "@/server/auth/guard";

export const dynamic = "force-dynamic";

/** Download the exact generated FFData bytes preserved at generation. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    requireCapability(p, "filings_write");
    const { id } = await params;
    const db = await getDb();
    const doc = await db.collection("filings").findOne({ _id: id as never });
    if (!doc || !doc.xml) throw new HttpError(404, "Filing XML not found.");
    return new Response(doc.xml as string, {
      status: 200,
      headers: { "Content-Type": "application/xml", "Content-Disposition": `attachment; filename="${id}.xml"` },
    });
  });
}
