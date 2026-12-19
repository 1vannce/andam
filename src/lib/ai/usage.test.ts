import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { asUser, type Db } from "@/db/as-user";
import { aiRequests } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { releaseTurn } from "@/db/ai-turns";
import { reserveTurn, startOfDay, usedToday } from "./usage";

let db: Db;
let close: () => Promise<void>;
let ana: { id: string };
let ben: { id: string };

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());
beforeEach(async () => {
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
});

const failsWith = (code: string) =>
  expect.objectContaining({ cause: expect.objectContaining({ code }) });

test("a day starts at midnight in the time zone", () => {
  // 7:30 AM on December 20 in Manila, which is 8 hours ahead of UTC.
  const now = new Date("2026-12-19T23:30:00Z");
  expect(startOfDay("Asia/Manila", now).toISOString()).toBe("2026-12-19T16:00:00.000Z");
  expect(startOfDay("UTC", now).toISOString()).toBe("2026-12-19T00:00:00.000Z");
});

const since = () => new Date(Date.now() - 60 * 60 * 1000);
const reserve = (owner: { id: string }, limit = 5, as = owner) =>
  asUser(db, as.id, (tx) => reserveTurn(tx, owner.id, since(), limit));

test("counts only the user's own turns since the start of the day", async () => {
  await db.insert(aiRequests).values([
    { ownerId: ana.id, createdAt: new Date(since().getTime() - 1000) },
    { ownerId: ben.id },
  ]);
  expect(await reserve(ana)).toEqual({ id: expect.any(String), used: 1 });
  expect(await reserve(ana)).toMatchObject({ used: 2 });

  expect(await asUser(db, ana.id, (tx) => usedToday(tx, ana.id, since()))).toBe(2);
  // Row level security hides Ben's rows, even when asked for them.
  expect(await asUser(db, ana.id, (tx) => usedToday(tx, ben.id, since()))).toBe(0);
});

// PGlite runs one transaction at a time anyway, so this checks the count, not the
// lock. The lock was checked by hand on Postgres 16: two tries at once ran in turn.
test("gives no turn past the limit, even to tries at the same moment", async () => {
  const tries = await Promise.all([1, 2, 3, 4].map(() => reserve(ana, 2)));
  expect(tries.filter(Boolean)).toHaveLength(2);
  expect(await reserve(ana, 2)).toBeNull();
});

test("a turn given back is only the user's own fresh one", async () => {
  const turn = (await reserve(ana))!;
  await releaseTurn(db, ben.id, turn.id);
  expect(await asUser(db, ana.id, (tx) => usedToday(tx, ana.id, since()))).toBe(1);
  await releaseTurn(db, ana.id, turn.id);
  expect(await asUser(db, ana.id, (tx) => usedToday(tx, ana.id, since()))).toBe(0);

  const [old] = await db
    .insert(aiRequests)
    .values({ ownerId: ana.id, createdAt: new Date(Date.now() - 10 * 60 * 1000) })
    .returning();
  await releaseTurn(db, ana.id, old.id);
  expect(await db.$count(aiRequests, eq(aiRequests.id, old.id))).toBe(1);
});

test("a user cannot undo a used turn, set its time, or add one for someone else", async () => {
  await reserve(ana);
  await expect(
    asUser(db, ana.id, (tx) => tx.delete(aiRequests)),
  ).rejects.toEqual(failsWith("42501"));
  await expect(
    asUser(db, ana.id, (tx) => tx.update(aiRequests).set({ createdAt: new Date(0) })),
  ).rejects.toEqual(failsWith("42501"));
  await expect(reserve(ben, 5, ana)).rejects.toEqual(failsWith("42501"));
  await expect(
    asUser(db, ana.id, (tx) =>
      tx.insert(aiRequests).values({ ownerId: ana.id, createdAt: new Date(2100, 0, 1) }),
    ),
  ).rejects.toEqual(failsWith("42501"));
  await expect(
    asUser(db, ana.id, (tx) => tx.execute(sql`truncate ai_requests`)),
  ).rejects.toEqual(failsWith("42501"));
});
