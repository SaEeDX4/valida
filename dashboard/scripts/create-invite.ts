/**
 * Operator CLI: create an invite directly against the database (the
 * break-glass path for the very first Super Admin, before any admin UI
 * session exists). Prints the one-time acceptance link — hand it over a
 * secure channel; the token is never stored in plain text.
 *
 *   MONGODB_URI=... npx tsx scripts/create-invite.ts --email a@b.c --name "Full Name" --role "Super Admin" [--employee EMP001]
 */
import { MongoClient } from "mongodb";
import { createInvite } from "../src/server/auth/service";
import { labelToRole, type ClientRole } from "../src/server/auth/roles";
import { dbName } from "../src/server/config";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set.");
  const email = arg("email");
  const name = arg("name");
  const roleLabel = (arg("role") ?? "Employee") as ClientRole;
  const employeeId = arg("employee");
  if (!email || !name) throw new Error("Usage: --email <email> --name <name> [--role <role>] [--employee <EMPxxx>]");
  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db(dbName());
    const invite = await createInvite(
      { userId: "operator-cli", displayName: "Operator CLI" },
      { email, role: labelToRole(roleLabel), employeeId: employeeId ?? null, displayName: name },
      db,
    );
    console.log(`Invite created for ${email} (${roleLabel}).`);
    console.log(`Acceptance link (valid 72h, single use): ${invite.acceptUrl}`);
    if (!invite.emailSent) console.log("Note: SMTP is not configured — the email was NOT sent; deliver the link securely yourself.");
  } finally {
    await client.close();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
