import { handle, json, fullPrincipal } from "@/server/http";
import { getDb } from "@/server/db";
import { requireCapability } from "@/server/auth/guard";
import { roleToLabel } from "@/server/auth/roles";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await fullPrincipal(req);
    requireCapability(p, "users_admin");
    const db = await getDb();
    const docs = await db.collection("users").find({}, { projection: { passwordHash: 0, recoveryCodes: 0, "totp.secretEnc": 0 } }).sort({ createdAt: 1 }).toArray();
    return json({
      users: docs.map((u) => ({
        id: u._id as unknown as string,
        email: u.email as string,
        name: u.displayName as string,
        title: (u.title as string) ?? "",
        role: roleToLabel(u.role as never),
        employeeId: (u.employeeId as string | null) ?? undefined,
        status: u.status as string,
        mfaEnrolled: Boolean((u as { totp?: { confirmedAt?: Date } }).totp),
        lastLoginAt: u.lastLoginAt ? (u.lastLoginAt as Date).toISOString() : undefined,
      })),
    });
  });
}
