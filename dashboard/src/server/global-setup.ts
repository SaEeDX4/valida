/**
 * Vitest global setup: ONE throwaway mongod for the whole test run
 * (loopback only, temp dbpath, no credentials). Its URI is written to a
 * well-known tmp file that src/server/testdb.ts reads; each suite then
 * uses its own randomly-named database on that server for isolation.
 */

import { spawn, type ChildProcess } from "child_process";
import { mkdtempSync, rmSync, writeFileSync, existsSync, unlinkSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

export const TEST_MONGO_URI_FILE = "/tmp/valida-test-mongo-uri.txt";

let proc: ChildProcess | null = null;
let dir = "";

function mongodBinary(): string {
  if (process.env.MONGOD_BINARY) return process.env.MONGOD_BINARY;
  const local = "/home/hatch/workspace/.work/mongodl/mongodb-linux-x86_64-ubuntu2404-8.3.16/bin/mongod";
  return existsSync(local) ? local : "mongod";
}

export async function setup(): Promise<void> {
  dir = mkdtempSync(join(process.env.HOME ?? tmpdir(), "workspace/.work/valida-testdb-"));
  const port = 27099;
  proc = spawn(
    mongodBinary(),
    ["--dbpath", dir, "--port", String(port), "--bind_ip", "127.0.0.1", "--nounixsocket"],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("mongod did not start in time")), 60_000);
    let buf = "";
    proc?.stdout?.on("data", (chunk: Buffer) => {
      buf += chunk.toString();
      if (buf.toLowerCase().includes("waiting for connections")) {
        clearTimeout(timeout);
        resolve();
      }
    });
    proc?.on("error", (e) => { clearTimeout(timeout); reject(e); });
    proc?.on("exit", (code) => { clearTimeout(timeout); reject(new Error(`mongod exited early (${code})`)); });
  });
  writeFileSync(TEST_MONGO_URI_FILE, `mongodb://127.0.0.1:${port}`);
}

export async function teardown(): Promise<void> {
  try { unlinkSync(TEST_MONGO_URI_FILE); } catch { /* already gone */ }
  if (proc) {
    proc.kill("SIGKILL");
    proc = null;
  }
  if (dir) rmSync(dir, { recursive: true, force: true });
}
