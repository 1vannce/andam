import "server-only";
import { requireUser } from "@/lib/session";
import { releaseTurn } from "./ai-turns";
import { asUser, type Tx } from "./as-user";
import { takeSeat } from "./invites";
import { getDb } from "./owner";
import { setUpAccount } from "./starter-data";

// The one way app code reads or changes a user's rows. The user comes from the
// session, never from the caller, and row level security is on inside `query`.
export async function queryAsUser<T>(
  query: (tx: Tx) => Promise<T>,
): Promise<T> {
  const user = await requireUser();
  return asUser(getDb(), user.id, query);
}

// Called by the sign-in callback, only for a user `checkAccess` refused. It takes a seat
// of the code, and `checkAccess` then lets them in. False when the code does not work.
export const joinWithCode = (user: { id: string }, code: string) =>
  takeSeat(getDb(), user.id, code);

// Called by the sign-in callback, after `checkAccess` let the user in.
export const prepareAccount = (user: { id: string; email: string }) =>
  setUpAccount(getDb(), user);

// Gives back the signed-in user's turn of the daily AI limit, for a try that got no
// answer. See src/db/ai-turns.ts.
export async function releaseAiTurn(turnId: string): Promise<void> {
  const user = await requireUser();
  await releaseTurn(getDb(), user.id, turnId);
}
