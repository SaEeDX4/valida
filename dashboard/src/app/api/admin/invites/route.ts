import { handle, json, mutationPrincipal } from "@/server/http";
import { createInvite } from "@/server/auth/service";
import { HttpError, requireCapability } from "@/server/auth/guard";
import { labelToRole, type ClientRole, type ServerRole } from "@/server/auth/roles";

export const dynamic = "force-dynamic";

const ROLES: ServerRole[] = ["super_admin", "finance", "manager", "employee"];
const LABELS: ClientRole[] = ["Super Admin", "Finance", "Manager", "Employee"];

export async function POST(req: Request): Promise<Response> {
  return handle(async () => {
    const p = await mutationPrincipal(req);
    const body = (await req.json()) as { email?: string; role?: string; employeeId?: string | null; displayName?: string; name?: string; title?: string };
    // Accept the role as a server role ("finance") or as the UI label
    // ("Finance") — the admin UI sends labels.
    const role: ServerRole | null = body.role && ROLES.includes(body.role as ServerRole)
      ? (body.role as ServerRole)
      : body.role && LABELS.includes(body.role as ClientRole)
        ? labelToRole(body.role as ClientRole)
        : null;
    if (!body.email || !role) throw new HttpError(400, "Email and a valid role are required.");
    body.role = role;
    // Super Admin invites anyone; Finance may invite employee accounts only.
    if (p.role === "finance") {
      if (body.role !== "employee") throw new HttpError(403, "Finance can invite employee accounts only.");
    } else {
      requireCapability(p, "users_admin");
    }
    const result = await createInvite(p, { email: body.email, role, employeeId: body.employeeId ?? null, displayName: body.displayName ?? body.name, title: body.title });
    return json({ ok: true, acceptUrl: result.acceptUrl, emailSent: result.emailSent });
  });
}
