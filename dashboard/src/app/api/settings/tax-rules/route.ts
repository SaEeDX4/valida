import { handle, json, fullPrincipal } from "@/server/http";
import { getDb } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    await fullPrincipal(req);
    const db = await getDb();
    const docs = await db.collection("tax_rule_sets").find({}).toArray();
    return json({
      ruleSets: docs.map((d) => ({
        id: d._id as unknown as string, version: d.version as string, status: d.status as string,
        effectiveFrom: (d.effectiveFrom as Date)?.toISOString(), effectiveTo: (d.effectiveTo as Date | null)?.toISOString() ?? null,
      })),
    });
  });
}
