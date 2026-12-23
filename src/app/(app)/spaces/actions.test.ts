import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { queryAsUser } from "@/db";
import { asUser, type Db } from "@/db/as-user";
import { profiles, spaces } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { requireUser } from "@/lib/session";
import { setSpaceSchedule } from "./actions";

// The real action on a real (in-memory) database, with only the session faked.
vi.mock("@/db");
vi.mock("@/lib/session");
vi.mock("next/cache");

let db: Db;
let close: () => Promise<void>;
let ana: { id: string; email: string };
let ben: { id: string; email: string };
let spaceId: string;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

beforeEach(async () => {
  vi.clearAllMocks();
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
  await db.insert(profiles).values([{ ownerId: ana.id }, { ownerId: ben.id }]);
  [{ id: spaceId }] = await db
    .insert(spaces)
    .values({ ownerId: ana.id, name: "Radio Basics 2" })
    .returning({ id: spaces.id });
  signInAs(ana);
});

function signInAs(user: { id: string; email: string }) {
  vi.mocked(requireUser).mockResolvedValue(user);
  vi.mocked(queryAsUser).mockImplementation((query) => asUser(db, user.id, query));
}

const schedule = async () =>
  (await db.query.spaces.findFirst({ where: eq(spaces.id, spaceId) }))!.schedule;

test("class times typed by hand are saved, and empty rows left out", async () => {
  const result = await setSpaceSchedule({
    id: spaceId,
    schedule: [
      { days: " TTh ", time: "1:00-2:30 PM", room: "NGE 301" },
      { days: "", time: "", room: "" },
    ],
  });
  expect(result).toEqual({});
  expect(await schedule()).toEqual([{ days: "TTh", time: "1:00-2:30 PM", room: "NGE 301" }]);
});

test("taking every class time away leaves none", async () => {
  await setSpaceSchedule({ id: spaceId, schedule: [{ days: "M", time: "8:00-9:00", room: "" }] });
  expect(await setSpaceSchedule({ id: spaceId, schedule: [] })).toEqual({});
  expect(await schedule()).toBeNull();
});

test("days or a time that cannot be read are not saved", async () => {
  expect(
    await setSpaceSchedule({
      id: spaceId,
      schedule: [{ days: "TBA", time: "8:00-9:00", room: "" }],
    }),
  ).toEqual({ error: "Write the days like MWF, TTh or Sat." });
  expect(
    await setSpaceSchedule({ id: spaceId, schedule: [{ days: "MW", time: "", room: "Gym" }] }),
  ).toEqual({ error: "Write the time like 7:30-9:00 AM." });
  expect(await schedule()).toBeNull();
});

test("another user's subject is not changed", async () => {
  signInAs(ben);
  expect(
    await setSpaceSchedule({ id: spaceId, schedule: [{ days: "M", time: "8:00-9:00", room: "" }] }),
  ).toEqual({ error: "This is no longer here. Reload the page." });
  expect(await schedule()).toBeNull();
});
