import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Matches the "@/" import alias from tsconfig.json.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
