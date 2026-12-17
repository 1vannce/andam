import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";
import { requireSsl } from "./src/db/require-ssl";

// Never replaces a value that is already set in the shell.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: requireSsl(process.env.DATABASE_URL ?? "") },
});
