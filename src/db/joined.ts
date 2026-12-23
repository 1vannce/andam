import "server-only";
import { describeError } from "./describe-error";
import { hasSeat } from "./invites";
import { getDb } from "./owner";

// Whether a user joined with an invite code or has an open place. Only for `checkAccess`, which runs before
// there is a user to query as. Not in ./index, which needs `checkAccess` itself.
// Next.js logs what this throws, so the user's ID in a database error must not be in it.
export async function hasJoined(userId: string): Promise<boolean> {
  try {
    return await hasSeat(getDb(), userId);
  } catch (error) {
    throw new Error(`The invite check failed. ${describeError(error)}`);
  }
}
