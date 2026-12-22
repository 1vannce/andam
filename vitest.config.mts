import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Matches the "@/" import alias from tsconfig.json.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Next.js swaps this guard for an empty file on the server. Tests do the same.
      "server-only": "next/dist/compiled/server-only/empty.js",
    },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    // Each database test file starts its own PGlite. On a busy laptop that can pass the
    // 10 second default, so its setup gets longer and fewer files run at the same time.
    hookTimeout: 60_000,
    maxWorkers: process.env.CI ? undefined : Math.min(4, Math.max(1, availableParallelism() - 1)),
  },
});
