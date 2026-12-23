import "server-only";
import { requireUser } from "@/lib/session";
import { readShare, releaseTurn, takeTurn, type AiRules } from "./ai-turns";
import { asUser, type Tx } from "./as-user";
import { countJoin, findClassPack } from "./class-packs";
import { canDeleteAccounts, removeAccount } from "./delete-account";
import { takeSeat } from "./invites";
import { openPlacesFrom, takeOpenPlace } from "./open-places";
import { getDb } from "./owner";
import type { AiAction } from "./schema";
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

// The same, with no code, while open sign-up is on. False when every place is taken: the user
// is then in line. See ./open-places.ts.
export const joinOpenly = (user: { id: string }) =>
  takeOpenPlace(getDb(), user.id, openPlacesFrom(process.env.OPEN_PLACES));

// Called by the sign-in callback, after `checkAccess` let the user in.
export const prepareAccount = (user: { id: string; email: string }) =>
  setUpAccount(getDb(), user);

// Deletes the signed-in user's account and all its rows, as the database owner. `removeFiles`
// runs first: the account stays when it throws. See ./delete-account.ts.
export async function deleteOwnAccount(removeFiles: () => Promise<void>): Promise<void> {
  const user = await requireUser();
  if (!(await canDeleteAccounts(getDb()))) {
    throw new Error("This database connection may not delete accounts.");
  }
  await removeFiles();
  await removeAccount(getDb(), user);
}

// What the signed-in user has left of today's AI help. It counts everyone's turns, so it
// runs as the database owner, and gives back numbers only. See src/db/ai-turns.ts.
export async function aiShare(rules: AiRules) {
  const user = await requireUser();
  return readShare(getDb(), user.id, rules);
}

// Takes one of today's turns for the signed-in user, if they and the app have one left.
export async function takeAiTurn(action: AiAction, rules: AiRules) {
  const user = await requireUser();
  return takeTurn(getDb(), user.id, action, rules);
}

// Gives back the signed-in user's turn of the daily AI limit, for a try that got no
// answer. See src/db/ai-turns.ts.
export async function releaseAiTurn(turnId: string): Promise<void> {
  const user = await requireUser();
  await releaseTurn(getDb(), user.id, turnId);
}

// The formats behind a classmate's code, for the signed-in user. As the database owner, since
// the row is not theirs: it needs the whole code, and gives no owner. See ./class-packs.ts.
export async function readClassPack(code: string) {
  await requireUser();
  return findClassPack(getDb(), code);
}

// Counts the signed-in user as one more who joined. The one who shared sees only the number.
export async function countClassPackJoin(code: string): Promise<void> {
  await requireUser();
  await countJoin(getDb(), code);
}
