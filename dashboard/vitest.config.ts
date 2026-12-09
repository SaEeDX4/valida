import { defineConfig } from "vitest/config";
import path from "path";
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  // DB-backed suites each spawn a throwaway local mongod — serialised so
  // they never compete for memory/ports on small machines.
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    fileParallelism: false,
    globalSetup: ["./src/server/global-setup.ts"],
  },
});
