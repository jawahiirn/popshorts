import { defineConfig } from "vitest/config";

// Most tests start an in-memory Postgres, which can pass Vitest's 5 second default on a busy machine.
export default defineConfig({ test: { testTimeout: 60_000, hookTimeout: 60_000 } });
