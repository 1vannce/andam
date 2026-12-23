import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { queryAsUser } from "@/db";
import { asUser, type Db } from "@/db/as-user";
import { profiles, spaces } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { requireUser } from "@/lib/session";
import { applyStudyLoad } from "./actions";

// The real action on a real (in-memory) database, with only the session faked.
vi.mock("@/db");
vi.mock("@/lib/session");
vi.mock("next/cache");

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

const spacesOf = (user: { id: string }) =>
  db.select().from(spaces).where(eq(spaces.ownerId, user.id)).orderBy(spaces.name);

const meeting = { days: "MW", time: "7:30-9:00 AM", room: "NGE 301" };

test("makes a subject for each row, with its color and schedule", async () => {
  expect(
    await applyStudyLoad({
      subjects: [
        { name: " Signal Routing ", color: "teal", meetings: [meeting] },
        { name: "Understanding the Self", color: null, meetings: [] },
      ],
    }),
  ).toEqual({});
  expect(await spacesOf(ana)).toMatchObject([
    { name: "Signal Routing", color: "teal", schedule: [meeting] },
    { name: "Understanding the Self", color: "red", schedule: null },
  ]);
});

test("a row with the name of a subject she has updates its schedule only", async () => {
  await db.insert(spaces).values({ ownerId: ana.id, name: "Biology", color: "blue" });
  await applyStudyLoad({ subjects: [{ name: "biology", color: "pink", meetings: [meeting] }] });
  expect(await spacesOf(ana)).toMatchObject([
    { name: "Biology", color: "blue", schedule: [meeting] },
  ]);
});

test("an archived subject with the same name is left alone", async () => {
  await db.insert(spaces).values({ ownerId: ana.id, name: "Biology", archivedAt: new Date() });
  await applyStudyLoad({ subjects: [{ name: "Biology", color: null, meetings: [] }] });
  expect(await spacesOf(ana)).toHaveLength(2);
});

test("the same name twice on one list is set up once", async () => {
  await applyStudyLoad({
    subjects: [
      { name: "Physics", color: null, meetings: [] },
      { name: "PHYSICS", color: null, meetings: [] },
    ],
  });
  expect(await spacesOf(ana)).toHaveLength(1);
});

test("never touches another user's subject with the same name", async () => {
  await db.insert(spaces).values({ ownerId: ben.id, name: "Biology" });
  await applyStudyLoad({ subjects: [{ name: "Biology", color: null, meetings: [meeting] }] });
  expect(await spacesOf(ben)).toMatchObject([{ schedule: null }]);
  expect(await spacesOf(ana)).toHaveLength(1);
});

test.each([
  [{ subjects: [] }, "Keep at least one subject."],
  [
    { subjects: [{ name: " ", color: null, meetings: [] }] },
    "Type a name for each subject you keep.",
  ],
  [{ subjects: [{ name: "x", color: "gold", meetings: [] }] }, undefined],
  [
    {
      subjects: Array.from({ length: 21 }, (_, i) => ({
        name: `S${i}`,
        color: null,
        meetings: [],
      })),
    },
    "Use 20 subjects or fewer.",
  ],
  [
    {
      subjects: [
        { name: "x", color: null, meetings: [{ days: "M", time: "x".repeat(41), room: "" }] },
      ],
    },
    undefined,
  ],
])("refuses bad rows: %#", async (input, message) => {
  const result = await applyStudyLoad(input as never);
  expect(result.error).toBe(message ?? result.error);
  expect(result.error).toBeTruthy();
  expect(await spacesOf(ana)).toHaveLength(0);
});

test("rows with the same name join their class times, and empty times are left out", async () => {
  const lab = { days: "F", time: "1:00-4:00 PM", room: "CL 2" };
  await applyStudyLoad({
    subjects: [
      { name: "Physics", color: null, meetings: [meeting, { days: "", time: "", room: "" }] },
      { name: "physics", color: null, meetings: [lab] },
    ],
  });
  expect(await spacesOf(ana)).toMatchObject([{ name: "Physics", schedule: [meeting, lab] }]);
});

test("a row with no class times keeps a subject's schedule", async () => {
  await db.insert(spaces).values({ ownerId: ana.id, name: "Biology", schedule: [meeting] });
  await applyStudyLoad({ subjects: [{ name: "Biology", color: null, meetings: [] }] });
  expect(await spacesOf(ana)).toMatchObject([{ schedule: [meeting] }]);
});

test("the database refuses a schedule that is not a short list", async () => {
  const five = Array.from({ length: 5 }, () => meeting);
  await expect(
    db.insert(spaces).values({ ownerId: ana.id, name: "x", schedule: five }),
  ).rejects.toThrow();
});
