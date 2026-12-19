import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { asUser, type Db } from "@/db/as-user";
import { aiRequests } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { recordUse, startOfDay, usedToday } from "./usage";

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

test("counts only the user's own answers since the start of the day", async () => {
  const since = new Date(Date.now() - 60 * 60 * 1000);
  await db.insert(aiRequests).values([
    { ownerId: ana.id, createdAt: new Date(since.getTime() - 1000) },
    { ownerId: ben.id },
  ]);
  await asUser(db, ana.id, async (tx) => {
    await recordUse(tx, ana.id);
    await recordUse(tx, ana.id);
  });

  expect(await asUser(db, ana.id, (tx) => usedToday(tx, ana.id, since))).toBe(2);
  // Row level security hides Ben's rows, even when asked for them.
  expect(await asUser(db, ana.id, (tx) => usedToday(tx, ben.id, since))).toBe(0);
});

test("a user cannot undo a used turn, or add one for someone else", async () => {
  await asUser(db, ana.id, (tx) => recordUse(tx, ana.id));
  await expect(
    asUser(db, ana.id, (tx) => tx.delete(aiRequests)),
  ).rejects.toEqual(failsWith("42501"));
  await expect(
    asUser(db, ana.id, (tx) => tx.update(aiRequests).set({ createdAt: new Date(0) })),
  ).rejects.toEqual(failsWith("42501"));
  await expect(
    asUser(db, ana.id, (tx) => recordUse(tx, ben.id)),
  ).rejects.toEqual(failsWith("42501"));
  await expect(
    asUser(db, ana.id, (tx) => tx.execute(sql`truncate ai_requests`)),
  ).rejects.toEqual(failsWith("42501"));
});
