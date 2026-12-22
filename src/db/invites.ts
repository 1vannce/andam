import { randomInt } from "node:crypto";
import { and, asc, count, eq, isNotNull } from "drizzle-orm";
import type { Db } from "./as-user";
import { inviteCodes, inviteUses, openPlaces } from "./schema";

// No 0, O, 1, I or L, which look alike in a chat message.
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 10;

// How codes are kept and compared: capitals and digits only, so "abcde-fghjk" typed on a
// phone still matches.
export const normalizeCode = (typed: string) =>
  typed.toUpperCase().replace(/[^A-Z0-9]/g, "");

// Easier to read out and type: "ABCDE-FGHJK".
export const showCode = (code: string) => code.replace(/(.{5})(?=.)/g, "$1-");

export const makeCode = () =>
  Array.from({ length: CODE_LENGTH }, () => LETTERS[randomInt(LETTERS.length)]).join("");

export async function createInvite(
  db: Db,
  { seats, course }: { seats: number; course?: string },
): Promise<string> {
  const code = makeCode();
  await db.insert(inviteCodes).values({ code, seats, course });
  return code;
}

// Nobody new can join with it. People who already did stay in.
export async function closeInvite(db: Db, typed: string): Promise<boolean> {
  const closed = await db
    .update(inviteCodes)
    .set({ seats: 0 })
    .where(eq(inviteCodes.code, normalizeCode(typed)))
    .returning({ code: inviteCodes.code });
  return closed.length > 0;
}

export const listInvites = (db: Db) =>
  db
    .select({
      code: inviteCodes.code,
      course: inviteCodes.course,
      seats: inviteCodes.seats,
      used: count(inviteUses.ownerId),
    })
    .from(inviteCodes)
    .leftJoin(inviteUses, eq(inviteUses.code, inviteCodes.code))
    .groupBy(inviteCodes.code)
    .orderBy(asc(inviteCodes.createdAt));

// In a transaction, like every query of the app: the test database keeps connections
// apart only inside one. See playwright.config.ts.
// A seat is one of an invite code, or an open place (./open-places.ts).
export function hasSeat(db: Db, userId: string): Promise<boolean> {
  return db.transaction(
    async (tx) =>
      (await tx.$count(inviteUses, eq(inviteUses.ownerId, userId))) > 0 ||
      (await tx.$count(
        openPlaces,
        and(eq(openPlaces.ownerId, userId), isNotNull(openPlaces.letInAt)),
      )) > 0,
  );
}

// Takes one seat for the user. False when there is no such code or it is full.
export async function takeSeat(db: Db, userId: string, typed: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    // The lock makes sign-ins with the same code wait for each other, so two people
    // cannot both take the last seat.
    const [invite] = await tx
      .select()
      .from(inviteCodes)
      .where(eq(inviteCodes.code, normalizeCode(typed)))
      .for("update");
    if (!invite) return false;
    const used = await tx.$count(inviteUses, eq(inviteUses.code, invite.code));
    if (used >= invite.seats) return false;
    await tx
      .insert(inviteUses)
      .values({ ownerId: userId, code: invite.code })
      .onConflictDoNothing();
    return true;
  });
}
