import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { countAiUse, readShare, releaseTurn, shareOut, takeTurn, type AiRules } from "./ai-turns";
import { asUser, type Db } from "./as-user";
import { removeAccount } from "./delete-account";
import { aiPastRequests, aiRequests, profiles } from "./schema";
import { addUser, createTestDb } from "./test-db";

let db: Db;
let close: () => Promise<void>;
let ana: { id: string };
let ben: { id: string };

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());
beforeEach(async () => {
  // The total counts everyone, so each test starts with nobody's turns.
  await db.delete(aiRequests);
  await db.delete(aiPastRequests);
  ana = await letIn("ana@example.com");
  ben = await letIn("ben@example.com");
});

// A person the app let in, who has a profile.
async function letIn(email: string) {
  const user = await addUser(db, email);
  await db.insert(profiles).values({ ownerId: user.id });
  return user;
}

const failsWith = (code: string) =>
  expect.objectContaining({ cause: expect.objectContaining({ code }) });

const HOUR = 60 * 60 * 1000;
const since = new Date(Date.now() - HOUR);
const rules = (changes: Partial<AiRules> = {}): AiRules => ({
  limit: 20,
  total: 100,
  since,
  ...changes,
});
const daysAgo = (days: number) => new Date(since.getTime() - days * 24 * HOUR);
const addRows = (owner: { id: string }, count: number, createdAt = new Date()) =>
  db.insert(aiRequests).values(Array.from({ length: count }, () => ({ ownerId: owner.id, createdAt })));
const addPeople = (count: number) =>
  Promise.all(Array.from({ length: count }, (_, i) => letIn(`person${i}@example.com`)));

describe("a person's share", () => {
  const use = { own: 0, everyone: 0 };

  test.each([
    [1, 20],
    [5, 20],
    [6, 16],
    [10, 10],
    [33, 3],
    [50, 3],
  ])("with %i people is %i", (people, limit) => {
    expect(shareOut({ ...use, people }, rules())).toEqual({
      limit,
      left: limit,
      sharedUsedUp: false,
    });
  });

  test("is never above the limit of one person, even when that is under 3", () => {
    expect(shareOut({ ...use, people: 1 }, rules({ limit: 2 }))).toMatchObject({ limit: 2, left: 2 });
  });

  test("is 0 left, never below, when it drops under what they used", () => {
    expect(shareOut({ own: 15, everyone: 20, people: 10 }, rules())).toEqual({
      limit: 10,
      left: 0,
      sharedUsedUp: false,
    });
  });

  test("never shows more left than the whole app has", () => {
    expect(shareOut({ own: 0, everyone: 98, people: 50 }, rules())).toMatchObject({ left: 2 });
    expect(shareOut({ own: 0, everyone: 105, people: 50 }, rules())).toEqual({
      limit: 3,
      left: 0,
      sharedUsedUp: true,
    });
  });
});

test("counts the user's own turns since the start of the day", async () => {
  await addRows(ana, 1, new Date(since.getTime() - 1000));
  expect(await readShare(db, ana.id, rules())).toEqual({ left: 20, limit: 20, sharedUsedUp: false });
  expect(await takeTurn(db, ana.id, "draft", rules())).toEqual({
    status: "ok",
    id: expect.any(String),
    share: { left: 19, limit: 20, sharedUsedUp: false },
  });
  expect(await takeTurn(db, ana.id, "draft", rules())).toMatchObject({ share: { left: 18 } });
  expect(await readShare(db, ana.id, rules())).toMatchObject({ left: 18 });
  // Ben's own are untouched.
  expect(await readShare(db, ben.id, rules())).toMatchObject({ left: 20 });
});

test("counts the people of the last 7 days, and the one asking on their first try", async () => {
  const people = await addPeople(9);
  for (const person of people) await addRows(person, 1, daysAgo(6));
  // Nine others and Ana.
  expect(await readShare(db, ana.id, rules())).toMatchObject({ limit: 10 });
  // Her first turn does not count her twice.
  await takeTurn(db, ana.id, "draft", rules());
  expect(await readShare(db, ana.id, rules())).toMatchObject({ limit: 10, left: 9 });

  await addRows(ben, 1, new Date(daysAgo(6).getTime() - 1000));
  expect(await readShare(db, ana.id, rules())).toMatchObject({ limit: 10 });
});

test("50 people get 3 each until the app's total runs out", async () => {
  const people = await addPeople(50);
  for (const person of people) await addRows(person, 1, daysAgo(1));
  let given = 0;
  for (const person of people) {
    for (let i = 0; i < 4; i++) {
      const turn = await takeTurn(db, person.id, "draft", rules());
      if (turn.status === "ok") given += 1;
      else expect(turn.status).toBe(given < 100 ? "used-up" : "shared-used-up");
    }
  }
  expect(given).toBe(100);
  expect(await db.$count(aiRequests, sql`${aiRequests.createdAt} >= ${since.toISOString()}`)).toBe(100);
});

test("says which limit was reached: the user's own or the app's total", async () => {
  const small = rules({ limit: 3, total: 5 });
  await addRows(ana, 3);
  expect(await takeTurn(db, ana.id, "draft", small)).toEqual({
    status: "used-up",
    share: { left: 0, limit: 3, sharedUsedUp: false },
  });
  await takeTurn(db, ben.id, "draft", small);
  expect(await takeTurn(db, ben.id, "draft", small)).toEqual({
    status: "ok",
    id: expect.any(String),
    // The last one of the app, so Ben has none left of his 3 either.
    share: { left: 0, limit: 3, sharedUsedUp: true },
  });
  expect(await takeTurn(db, ben.id, "draft", small)).toMatchObject({ status: "shared-used-up" });
  expect(await takeTurn(db, ana.id, "draft", small)).toMatchObject({ status: "shared-used-up" });
});

// PGlite runs one transaction at a time anyway, so this checks the count, not the lock.
// The lock was checked by hand on Postgres 16: 200 tries at once by 50 people gave exactly
// 100 turns, and without the lock they passed the total.
test("two people cannot both take the last turn", async () => {
  await addRows(await letIn("cara@example.com"), 4);
  const tries = await Promise.all([ana, ben].map(({ id }) => takeTurn(db, id, "draft", rules({ total: 5 }))));
  expect(tries.map(({ status }) => status).sort()).toEqual(["ok", "shared-used-up"]);
});

test("gives no turn past a person's limit, even to tries at the same moment", async () => {
  const tries = await Promise.all([1, 2, 3, 4].map(() => takeTurn(db, ana.id, "draft", rules({ limit: 2 }))));
  expect(tries.filter(({ status }) => status === "ok")).toHaveLength(2);
});

test("one person's rows past their limit do not use up everyone's total", async () => {
  await addRows(ana, 150);
  expect(await readShare(db, ana.id, rules())).toMatchObject({ left: 0, sharedUsedUp: false });
  // At most 20 of hers count, so 80 are left for the others.
  expect(await readShare(db, ben.id, rules({ limit: 20, total: 21 }))).toMatchObject({ left: 1 });
  expect(await takeTurn(db, ben.id, "draft", rules())).toMatchObject({ status: "ok" });
});

test("deleting an account does not give the app's total back", async () => {
  await addRows(ana, 5);
  await addRows(ana, 3, daysAgo(4));
  await removeAccount(db, { ...ana, email: "ana@example.com" });
  // Today's five, and none of the older ones.
  expect(await db.$count(aiPastRequests)).toBe(5);
  expect(await readShare(db, ben.id, rules({ total: 5 }))).toMatchObject({ sharedUsedUp: true });
  expect(await readShare(db, ben.id, rules({ total: 7 }))).toMatchObject({ left: 2 });
});

test("rows of accounts the app did not let in count for nobody", async () => {
  for (const email of ["out1@example.com", "out2@example.com"]) {
    await addRows(await addUser(db, email), 20);
  }
  // Neither the total nor the number of people changes.
  expect(await readShare(db, ana.id, rules({ total: 30 }))).toEqual({
    left: 20,
    limit: 20,
    sharedUsedUp: false,
  });
});

test("a turn given back goes to the person and to the total", async () => {
  const one = rules({ total: 1 });
  const turn = await takeTurn(db, ana.id, "draft", one);
  if (turn.status !== "ok") throw new Error("no turn");
  expect(await readShare(db, ben.id, one)).toMatchObject({ left: 0, sharedUsedUp: true });
  await releaseTurn(db, ana.id, turn.id);
  expect(await readShare(db, ana.id, one)).toMatchObject({ left: 1, sharedUsedUp: false });
  expect(await takeTurn(db, ben.id, "draft", one)).toMatchObject({ status: "ok" });
});

test("a turn given back is only the user's own fresh one", async () => {
  const turn = await takeTurn(db, ana.id, "draft", rules());
  if (turn.status !== "ok") throw new Error("no turn");
  await releaseTurn(db, ben.id, turn.id);
  expect(await db.$count(aiRequests, eq(aiRequests.id, turn.id))).toBe(1);
  await releaseTurn(db, ana.id, turn.id);
  expect(await db.$count(aiRequests, eq(aiRequests.id, turn.id))).toBe(0);

  const [old] = await db
    .insert(aiRequests)
    .values({ ownerId: ana.id, createdAt: new Date(Date.now() - 10 * 60 * 1000) })
    .returning();
  await releaseTurn(db, ana.id, old.id);
  expect(await db.$count(aiRequests, eq(aiRequests.id, old.id))).toBe(1);
});

test("a user can only read their own turns, never add, change or undo one", async () => {
  await addRows(ben, 2);
  await takeTurn(db, ana.id, "draft", rules());
  expect(await asUser(db, ana.id, (tx) => tx.$count(aiRequests))).toBe(1);
  await expect(
    asUser(db, ana.id, (tx) => tx.delete(aiRequests)),
  ).rejects.toEqual(failsWith("42501"));
  await expect(
    asUser(db, ana.id, (tx) => tx.update(aiRequests).set({ createdAt: new Date(0) })),
  ).rejects.toEqual(failsWith("42501"));
  for (const owner of [ana, ben]) {
    await expect(
      asUser(db, ana.id, (tx) =>
        tx.execute(sql`insert into ai_requests (owner_id) values (${owner.id})`),
      ),
    ).rejects.toEqual(failsWith("42501"));
  }
  await expect(
    asUser(db, ana.id, (tx) =>
      tx.insert(aiRequests).values({ ownerId: ana.id, createdAt: new Date(2100, 0, 1) }),
    ),
  ).rejects.toEqual(failsWith("42501"));
  await expect(
    asUser(db, ana.id, (tx) => tx.execute(sql`truncate ai_requests`)),
  ).rejects.toEqual(failsWith("42501"));
});

test("each answer keeps what it was for, and only these actions", async () => {
  await takeTurn(db, ana.id, "quiz", rules());
  await expect(
    db.execute(sql`insert into ai_requests (owner_id, action) values (${ana.id}, 'other')`),
  ).rejects.toEqual(failsWith("23514"));
  // Users still cannot add one, or change what it was for.
  await expect(
    asUser(db, ana.id, (tx) => tx.insert(aiRequests).values({ ownerId: ana.id, action: "draft" })),
  ).rejects.toEqual(failsWith("42501"));
  await expect(
    asUser(db, ana.id, (tx) => tx.update(aiRequests).set({ action: "draft" })),
  ).rejects.toEqual(failsWith("42501"));
  expect(await db.query.aiRequests.findMany()).toMatchObject([{ action: "quiz" }]);
});

test("the count per action has everyone's answers, deleted accounts too, and no names", async () => {
  expect((await countAiUse(db)).map(({ all }) => all)).toEqual([0, 0, 0, 0]);
  await addRows(ana, 1);
  await takeTurn(db, ana.id, "draft", rules());
  await takeTurn(db, ben.id, "quiz", rules());
  await takeTurn(db, ben.id, "quiz", rules());
  await db.insert(aiRequests).values({ ownerId: ana.id, action: "quiz", createdAt: daysAgo(30) });
  await removeAccount(db, { id: ben.id, email: "ben@example.com" });
  expect(await db.query.aiPastRequests.findMany()).toMatchObject([{ action: "quiz" }, { action: "quiz" }]);
  expect(await countAiUse(db)).toEqual([
    { action: "quiz", week: 2, all: 3 },
    { action: "draft", week: 1, all: 1 },
    { action: null, week: 1, all: 1 },
    { action: "format", week: 0, all: 0 },
    { action: "flashcards", week: 0, all: 0 },
  ]);
});
