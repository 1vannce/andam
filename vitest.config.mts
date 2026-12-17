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
  },
});
