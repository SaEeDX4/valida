/** MongoDB driver access — one pooled client per process (PRODUCTION-SPEC §1.3). */

import { MongoClient, type Db } from "mongodb";
import { assertProductionConfig, dbName, mongodbUri } from "./config";

declare global {
  // eslint-disable-next-line no-var
  var __validaMongo: Promise<MongoClient> | undefined;
}

export async function getDb(): Promise<Db> {
  assertProductionConfig();
  const uri = mongodbUri();
  if (!uri) throw new Error("MONGODB_URI is not configured.");
  if (!globalThis.__validaMongo) {
    const client = new MongoClient(uri, { maxPoolSize: 10 });
    globalThis.__validaMongo = client.connect();
  }
  const client = await globalThis.__validaMongo;
  return client.db(dbName());
}

/** Test hook: point the layer at an explicit client (mongodb-memory-server). */
export function __setMongoClientForTests(client: MongoClient | null, name = "valida_dashboard_test"): void {
  globalThis.__validaMongo = client ? Promise.resolve(client) : undefined;
  process.env.MONGODB_DB = name;
  if (client) process.env.MONGODB_URI = process.env.MONGODB_URI || "mongodb://injected-for-tests";
}
