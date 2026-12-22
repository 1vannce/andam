import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { asUser, type Db, type Tx } from "./as-user";
import { removeAccount } from "./delete-account";
import { createInvite, hasSeat, takeSeat } from "./invites";
import { openPlacesFrom, takeOpenPlace } from "./open-places";
import { openPlaces } from "./schema";
import { setUpAccount } from "./starter-data";
import { addUser, createTestDb } from "./test-db";

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());
beforeEach(() => db.delete(openPlaces));

let n = 0;
const person = () => addUser(db, `person${++n}@example.com`);
const people = (count: number) => Promise.all(Array.from({ length: count }, person));

test("only a whole number above 0 turns it on", () => {
  for (const off of [undefined, "", "0", "-1", "2.5", "ten", "1e9", "99999999"]) {
    expect(openPlacesFrom(off), String(off)).toBe(0);
  }
  expect(openPlacesFrom(" 20 ")).toBe(20);
});

test("while it is off, nobody gets a place or is put in line", async () => {
  const ana = await person();
  expect(await takeOpenPlace(db, ana.id, 0)).toBe(false);
  expect(await db.$count(openPlaces)).toBe(0);
});

test("no more people get in than there are places, also at the same moment", async () => {
  const all = await people(5);
  const inside = await Promise.all(all.map(({ id }) => takeOpenPlace(db, id, 2)));
  expect(inside.filter(Boolean)).toHaveLength(2);
  expect(await Promise.all(all.map(({ id }) => hasSeat(db, id)))).toEqual(inside);
  // Signing in again changes nothing.
  expect(await Promise.all(all.map(({ id }) => takeOpenPlace(db, id, 2)))).toEqual(inside);
});

test("more places go to the ones who waited longest, before someone new", async () => {
  const [first, second, third, late] = await people(4);
  for (const { id } of [first, second, third]) await takeOpenPlace(db, id, 1);
  expect(await takeOpenPlace(db, late.id, 2)).toBe(false);
  expect(await hasSeat(db, second.id)).toBe(true);
  expect(await hasSeat(db, third.id)).toBe(false);
});

test("fewer places take nobody's place away, and a deleted account frees one", async () => {
  const [ana, ben, cara] = await people(3);
  await takeOpenPlace(db, ana.id, 2);
  await takeOpenPlace(db, ben.id, 2);
  expect(await takeOpenPlace(db, cara.id, 1)).toBe(false);
  expect(await hasSeat(db, ben.id)).toBe(true);
  await removeAccount(db, ana);
  expect(await takeOpenPlace(db, cara.id, 2)).toBe(true);
});

test("someone in line who joins with a code leaves the line", async () => {
  const [ana, ben, cara] = await people(3);
  await takeOpenPlace(db, ana.id, 1);
  await takeOpenPlace(db, ben.id, 1);
  await takeOpenPlace(db, cara.id, 1);
  await takeSeat(db, ben.id, await createInvite(db, { seats: 1 }));
  await setUpAccount(db, ben);
  expect(await takeOpenPlace(db, cara.id, 2)).toBe(true);
  // An open place itself stays when its owner signs in.
  await setUpAccount(db, ana);
  expect(await hasSeat(db, ana.id)).toBe(true);
});

test("someone the owner blocked cannot join again, and their place is free", async () => {
  const [ana, ben] = await people(2);
  await takeOpenPlace(db, ana.id, 1);
  await db.update(openPlaces).set({ blocked: true }).where(eq(openPlaces.ownerId, ana.id));
  expect(await hasSeat(db, ana.id)).toBe(false);
  expect(await takeOpenPlace(db, ana.id, 9)).toBe(false);
  expect(await takeOpenPlace(db, ben.id, 1)).toBe(true);
});

test("a user can neither read the line nor get in through the Data API", async () => {
  const ana = await person();
  await takeOpenPlace(db, ana.id, 1);
  const denied = expect.objectContaining({ cause: expect.objectContaining({ code: "42501" }) });
  for (const tried of [
    (tx: Tx) => tx.select().from(openPlaces),
    (tx: Tx) => tx.insert(openPlaces).values({ ownerId: ana.id, letInAt: new Date() }),
    (tx: Tx) => tx.update(openPlaces).set({ letInAt: sql`now()` }).where(eq(openPlaces.ownerId, ana.id)),
    (tx: Tx) => tx.delete(openPlaces),
  ]) {
    await expect(asUser(db, ana.id, async (tx) => void (await tried(tx)))).rejects.toEqual(denied);
  }
});
