import "server-only";
import { requireUser } from "@/lib/session";
import { releaseTurn } from "./ai-turns";
import { asUser, type Tx } from "./as-user";
import { connect } from "./client";
import { setUpAccount } from "./starter-data";

let connection: ReturnType<typeof connect> | undefined;
const getDb = () => (connection ??= connect()).db;

// The one way app code reads or changes a user's rows. The user comes from the
// session, never from the caller, and row level security is on inside `query`.
export async function queryAsUser<T>(
  query: (tx: Tx) => Promise<T>,
): Promise<T> {
  const user = await requireUser();
  return asUser(getDb(), user.id, query);
}

// Called by the sign-in callback, after the allowlist check.
export const prepareAccount = (user: { id: string; email: string }) =>
  setUpAccount(getDb(), user);

// Gives back the signed-in user's turn of the daily AI limit, for a try that got no
// answer. See src/db/ai-turns.ts.
export async function releaseAiTurn(turnId: string): Promise<void> {
  const user = await requireUser();
  await releaseTurn(getDb(), user.id, turnId);
}
