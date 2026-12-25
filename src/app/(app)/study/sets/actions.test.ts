import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { queryAsUser } from "@/db";
import { asUser, type Db } from "@/db/as-user";
import { items, profiles, studySetItems, studySets } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { requireUser } from "@/lib/session";
import { MAX_IN_SET } from "@/lib/work-limits";
import { addSet, addToSet, deleteSet, editSet, orderSet, takeFromSet } from "./actions";
import { listSets, readSet } from "./read-sets";

vi.mock("@/db");
vi.mock("@/lib/session");
vi.mock("next/cache");
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  redirect: vi.fn(),
}));

let db: Db;
let close: () => Promise<void>;
let ana: { id: string; email: string };
let ben: { id: string; email: string };

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

beforeEach(async () => {
  vi.clearAllMocks();
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
  await db.insert(profiles).values([{ ownerId: ana.id }, { ownerId: ben.id }]);
  signInAs(ana);
});

function signInAs(user: { id: string; email: string }) {
  vi.mocked(requireUser).mockResolvedValue(user);
  vi.mocked(queryAsUser).mockImplementation((query) => asUser(db, user.id, query));
}

const NEW = { title: "Midterm", spaceId: null, examDate: "2026-03-09" };

async function makeSet(fields = NEW) {
  await addSet(fields);
  const [row] = await db.select().from(studySets).where(eq(studySets.ownerId, ana.id));
  return row;
}

async function addWork(kinds: string[], ownerId = ana.id) {
  const rows = await db
    .insert(items)
    .values(
      kinds.map((templateKind, i) => ({
        ownerId,
        kind: "work" as const,
        title: `${templateKind} ${i}`,
        content: { text: "x", templateKind },
      })),
    )
    .returning({ id: items.id });
  return rows.map(({ id }) => id);
}

const read = (setId: string) => asUser(db, ana.id, (tx) => readSet(tx, setId));

test("a new set opens, and can be changed and deleted without what is in it", async () => {
  const set = await makeSet();
  expect(set).toMatchObject(NEW);
  expect(redirect).toHaveBeenCalledWith(`/study/sets/${set.id}`);
  expect(await editSet({ setId: set.id, title: "Finals", spaceId: null, examDate: null })).toEqual({});

  const [note] = await addWork(["reviewer"]);
  expect(await addToSet({ setId: set.id, itemIds: [note] })).toEqual({});
  await deleteSet({ setId: set.id });
  expect(redirect).toHaveBeenLastCalledWith("/study");
  expect(await db.$count(studySetItems, eq(studySetItems.setId, set.id))).toBe(0);
  expect(await db.$count(items, eq(items.id, note))).toBe(1);
});

test("the next exam comes first, and one that is over last", async () => {
  const days = ["2020-01-01", null, "2090-02-01", "2090-01-01", "2021-01-01"];
  for (const day of days) await addSet({ title: day ?? "none", spaceId: null, examDate: day });
  const sets = await asUser(db, ana.id, listSets);
  expect(sets.map(({ title }) => title)).toEqual(["2090-01-01", "2090-02-01", "none", "2021-01-01", "2020-01-01"]);
});

test("a set needs a name and a real day", async () => {
  expect(await addSet({ ...NEW, title: "  " })).toEqual({ error: "Type a name for the study set." });
  expect((await addSet({ ...NEW, examDate: "soon" })).error).toBeTruthy();
  expect(redirect).not.toHaveBeenCalled();
});

test("a set is read first, then flashcards, then quizzes, and one thing is in it once", async () => {
  const set = await makeSet();
  const [quiz, cards, note, left] = await addWork(["quiz", "flashcards", "reviewer", "simple-notes"]);
  await addToSet({ setId: set.id, itemIds: [quiz, cards] });
  await addToSet({ setId: set.id, itemIds: [cards, note] });
  const found = (await read(set.id))!;
  expect(found.toRead.map(({ id }) => id)).toEqual([note]);
  expect(found.toPractice.map(({ id }) => id)).toEqual([cards, quiz]);
  expect(found.rest.map(({ id }) => id)).toEqual([left]);
  expect(await asUser(db, ana.id, listSets)).toMatchObject([{ title: "Midterm", count: 3 }]);

  expect(await takeFromSet({ setId: set.id, itemId: cards })).toEqual({});
  expect((await read(set.id))!.toPractice.map(({ id }) => id)).toEqual([quiz]);
});

test("the things in a set can be put in another order", async () => {
  const set = await makeSet();
  const [a, b, c, quiz, late] = await addWork(["reviewer", "reviewer", "reviewer", "quiz", "reviewer"]);
  await addToSet({ setId: set.id, itemIds: [a, quiz, b, c] });
  const order = async () => (await read(set.id))!.toRead.map(({ id }) => id);

  // One step at a time, as the arrows do it, and then all at once.
  for (const itemIds of [[a, c, b], [c, a, b], [b, c, a], [a, b, c], [c, a, b]]) {
    expect(await orderSet({ setId: set.id, itemIds, from: [await order()] })).toEqual({});
    expect(await order()).toEqual(itemIds);
  }
  expect((await read(set.id))!.toPractice.map(({ id }) => id)).toEqual([quiz]);

  // One taken out in another tab, and one sent twice, change nothing else.
  await takeFromSet({ setId: set.id, itemId: a });
  expect(await orderSet({ setId: set.id, itemIds: [b, a, c, b], from: [[c, a, b]] })).toEqual({});
  expect(await order()).toEqual([b, c]);
  expect(await db.$count(studySetItems, eq(studySetItems.setId, set.id))).toBe(3);

  // What is added next still goes last.
  await addToSet({ setId: set.id, itemIds: [late] });
  expect(await order()).toEqual([b, c, late]);
});

test("an order from a page that is behind does not overwrite the saved one", async () => {
  const set = await makeSet();
  const [a, b, c, late] = await addWork(["reviewer", "reviewer", "reviewer", "reviewer"]);
  await addToSet({ setId: set.id, itemIds: [a, b, c] });
  const order = async () => (await read(set.id))!.toRead.map(({ id }) => id);

  // The phone moves first, then a page still showing the first order.
  expect(await orderSet({ setId: set.id, itemIds: [a, c, b], from: [[a, b, c]] })).toEqual({});
  expect(await orderSet({ setId: set.id, itemIds: [b, a, c], from: [[a, b, c]] })).toEqual({
    error: "The order was changed somewhere else. Here is the saved order.",
  });
  expect(await order()).toEqual([a, c, b]);

  // A thing added or taken out somewhere else is not another order.
  await addToSet({ setId: set.id, itemIds: [late] });
  await takeFromSet({ setId: set.id, itemId: c });
  expect(await orderSet({ setId: set.id, itemIds: [b, a, c], from: [[a, c, b]] })).toEqual({});
  expect(await order()).toEqual([b, a, late]);
});

test("each kind in a set is checked against its own order", async () => {
  const set = await makeSet();
  const [one, cards, two] = await addWork(["quiz", "flashcards", "quiz"]);
  await addToSet({ setId: set.id, itemIds: [one, cards, two] });

  // The list shows the cards first, though they were added between the quizzes.
  const from = [[cards], [one, two]];
  expect(await orderSet({ setId: set.id, itemIds: [cards, two, one], from })).toEqual({});
  expect((await read(set.id))!.toPractice.map(({ id }) => id)).toEqual([cards, two, one]);
});

test("a set holds no more than its limit", async () => {
  const set = await makeSet();
  const works = await addWork(Array.from({ length: MAX_IN_SET + 1 }, () => "reviewer"));
  expect(await addToSet({ setId: set.id, itemIds: works.slice(0, MAX_IN_SET) })).toEqual({});
  for (const itemIds of [works, works.slice(-1)]) {
    expect((await addToSet({ setId: set.id, itemIds })).error).toContain("40 things");
  }
  // One that is in it already still fits.
  expect(await addToSet({ setId: set.id, itemIds: works.slice(0, 1) })).toEqual({});
});

test("another user's set and things stay out of reach", async () => {
  const set = await makeSet();
  const [theirs] = await addWork(["reviewer"], ben.id);
  await addToSet({ setId: set.id, itemIds: [theirs] });
  expect((await read(set.id))!.toRead).toEqual([]);

  signInAs(ben);
  const gone = { error: expect.stringContaining("no longer here") };
  expect(await addToSet({ setId: set.id, itemIds: [theirs] })).toEqual(gone);
  expect(await editSet({ ...NEW, setId: set.id, title: "Mine" })).toEqual(gone);
  expect(await orderSet({ setId: set.id, itemIds: [theirs], from: [[theirs]] })).toEqual(gone);
  expect(await deleteSet({ setId: set.id })).toEqual(gone);
  expect(await db.$count(studySets, eq(studySets.id, set.id))).toBe(1);
});
