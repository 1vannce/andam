import "server-only";
import { connect } from "./client";

let connection: ReturnType<typeof connect> | undefined;

// The database owner's connection, which skips row level security. Only src/db/ uses it.
export const getDb = () => (connection ??= connect()).db;
