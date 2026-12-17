import { DrizzleQueryError } from "drizzle-orm";

// Database errors can repeat private values: the query's data, or the host and user
// from DATABASE_URL. So print only the error code, which is enough to look it up.
export function describeError(error: unknown): string {
  const code = findCode(error);
  if (code) return `Error code ${code}`;
  if (error instanceof DrizzleQueryError) return "Database error with no code";
  return error instanceof Error ? error.message : "Unknown error";
}

function findCode(error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined;
  if ("code" in error && typeof error.code === "string") return error.code;
  return findCode(error.cause);
}
