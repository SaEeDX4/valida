import { handle, json, fullPrincipal } from "@/server/http";
import { getDb } from "@/server/db";
import { num } from "@/server/money";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    const db = await getDb();
    const filter: Record<string, unknown> = p.role === "employee" ? { employeeId: p.employeeId } : {};
    const docs = await db.collection("payslips").find(filter).sort({ period: -1 }).toArray();
    return json({
      payslips: docs.map((d) => {
        const doc = { ...(d.document as Record<string, unknown>) };
        const result = { ...(doc.result as Record<string, unknown>) };
        for (const k of Object.keys(result)) if (result[k] && typeof result[k] === "object") result[k] = num(result[k] as never);
        doc.result = result;
        return { id: d._id as unknown as string, runId: d.runId as string, employeeId: d.employeeId as string, period: d.period as string, issuedAt: (d.issuedAt as Date).toISOString(), document: doc };
      }),
    });
  });
}
