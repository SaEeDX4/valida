/**
 * Seed the database with the current demo dataset (employees, payroll
 * history, filings, leave, audit chain) — the go-live starting point the
 * spec's Phase 3 migration diffs against. Bank cache is loaded ONLY with
 * --with-bank (sandbox/fixture work); by default the connection is left
 * honestly not_connected.
 *
 *   MONGODB_URI=... npx tsx scripts/seed.ts [--with-bank]
 */
import { MongoClient } from "mongodb";
import { seedDatabase } from "../src/server/seedData";
import { dbName } from "../src/server/config";

async function main(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set — refusing to seed without an explicit target database.");
  const withBank = process.argv.includes("--with-bank");
  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db(dbName());
    const summary = await seedDatabase(db, { withBank });
    console.log(JSON.stringify({ seeded: true, db: db.databaseName, withBank, ...summary }, null, 2));
  } finally {
    await client.close();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
