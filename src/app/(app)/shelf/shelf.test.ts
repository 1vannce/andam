import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { queryAsUser } from "@/db";
import { asUser, type Db } from "@/db/as-user";
import { items, profiles, templates } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { requireUser } from "@/lib/session";
import { examsOf, leavesOf } from "@/lib/shelf";
import { workFormatsOf } from "@/lib/template-sections";
import { saveShelf } from "../items/actions";
import { addWorkFormats } from "./actions";

// The real actions on a real (in-memory) database, with only the session faked.
vi.mock("@/db");
vi.mock("@/lib/session");
vi.mock("next/cache");

type User = { id: string; email: string };
let db: Db;
let close: () => Promise<void>;
let ana: User;
let ben: User;
const REFUSED = { error: expect.any(String) };

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());
beforeEach(async () => {
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
  await db.insert(profiles).values([{ ownerId: ana.id }, { ownerId: ben.id }]);
  vi.mocked(requireUser).mockResolvedValue(ana);
  vi.mocked(queryAsUser).mockImplementation((query) => asUser(db, ana.id, query));
});
const addWork = async (user: User) =>
  (await db.insert(items).values({ ownerId: user.id, kind: "work", title: "x" }).returning())[0];
const topic = leavesOf(examsOf("accountancy")[0].topics[0])[0].id;

test("a work keeps its topics and its place in the portfolio, and its date does not change", async () => {
  const work = await addWork(ana);
  expect(
    await saveShelf({ id: work.id, topics: [topic, topic, "gone-topic"], portfolio: true }),
  ).toEqual({});
  const [saved] = await db.select().from(items).where(eq(items.id, work.id));
  expect(saved).toEqual({ ...work, reviewTopics: [topic], inPortfolio: true });
});

test("another user's work cannot be changed", async () => {
  const work = await addWork(ben);
  expect(await saveShelf({ id: work.id, topics: [], portfolio: true })).toEqual(REFUSED);
  expect((await db.select().from(items).where(eq(items.id, work.id)))[0].inPortfolio).toBe(false);
});

test("work formats are added once, and only for a course on the list", async () => {
  await db.update(profiles).set({ course: "other" }).where(eq(profiles.ownerId, ana.id));
  expect(await addWorkFormats()).toEqual(REFUSED);
  await db.update(profiles).set({ course: "it" }).where(eq(profiles.ownerId, ana.id));
  expect(await addWorkFormats()).toEqual({});
  expect(await addWorkFormats()).toEqual({});
  expect(await db.$count(templates, eq(templates.ownerId, ana.id))).toBe(workFormatsOf("it").length);
});
