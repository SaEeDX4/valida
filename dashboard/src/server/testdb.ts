/**
 * Test-only helper: connect the server data layer to the shared
 * throwaway mongod started by vitest's global setup, in a fresh
 * randomly-named database per suite (isolation without process churn).
 */

import { MongoClient, type Db } from "mongodb";
import { randomBytes } from "crypto";
import { readFileSync } from "fs";
import { __setMongoClientForTests } from "./db";
import { runMigrations } from "./migrations";
import { TEST_MONGO_URI_FILE } from "./global-setup";

export async function startTestDb(): Promise<{ db: Db; stop: () => Promise<void> }> {
  process.env.FIELD_ENCRYPTION_KEY = process.env.FIELD_ENCRYPTION_KEY ?? randomBytes(32).toString("base64");
  const uri = readFileSync(TEST_MONGO_URI_FILE, "utf8").trim();
  const name = `valida_test_${randomBytes(4).toString("hex")}`;
  const client = new MongoClient(uri);
  await client.connect();
  __setMongoClientForTests(client, name);
  const db = client.db(name);
  await runMigrations(db);
  return {
    db,
    stop: async () => {
      __setMongoClientForTests(null);
      await db.dropDatabase().catch(() => undefined);
      await client.close().catch(() => undefined);
    },
  };
}
