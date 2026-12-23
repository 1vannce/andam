import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { countClassPackJoin, queryAsUser, readClassPack } from "@/db";
import { joinClassPack, shareClassPack, stopSharing } from "@/app/(app)/formats/share/actions";
import { requireUser } from "@/lib/session";
import { formatsOfPacks, OWN_KIND } from "@/lib/template-sections";
import { asUser, type Db } from "./as-user";
import { countJoin, findClassPack } from "./class-packs";
import { countTypedCourses, startCourse } from "./course";
import { makeCode, showCode } from "./invites";
import { classPacks, profiles, templates } from "./schema";
import { addUser, createTestDb } from "./test-db";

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
const FORMAT = {
  name: "Chem lab report",
  sections: [
    { title: "Heading", instructions: "Name", blank: "saved" as const, fields: ["Name", "Section"] },
    { title: "Results", instructions: "My data", blank: "result" as const },
    { title: "Conclusion", instructions: "One paragraph." },
  ],
  rules: ["Use APA 7."],
};

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());
beforeEach(async () => {
  vi.resetAllMocks();
  await db.delete(classPacks);
  await db.delete(profiles);
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
  await db.insert(profiles).values([{ ownerId: ana.id }, { ownerId: ben.id }]);
  vi.mocked(readClassPack).mockImplementation((code) => findClassPack(db, code));
  vi.mocked(countClassPackJoin).mockImplementation((code) => countJoin(db, code));
  signInAs(ana);
});
function signInAs(user: User) {
  vi.mocked(requireUser).mockResolvedValue(user);
  vi.mocked(queryAsUser).mockImplementation((query) => asUser(db, user.id, query));
}
const formatsOf = (user: User) =>
  db.select().from(templates).where(eq(templates.ownerId, user.id));
async function share() {
  const [{ id }] = await db
    .insert(templates)
    .values({ ownerId: ana.id, kind: OWN_KIND, ...FORMAT })
    .returning();
  expect(await shareClassPack({ name: "Chem 101", formatIds: [id] })).toEqual({});
  const [pack] = await db.select().from(classPacks);
  return { id, pack };
}

test("a classmate gets a copy of the formats, once, and only the number of joins is kept", async () => {
  const { pack } = await share();
  signInAs(ben);
  // As typed on a phone.
  expect(await joinClassPack({ code: ` ${showCode(pack.code).toLowerCase()} ` })).toEqual({ added: 1 });
  expect(await joinClassPack({ code: pack.code })).toEqual({ added: 0 });
  expect(await formatsOf(ben)).toMatchObject([{ kind: OWN_KIND, ...FORMAT }]);
  expect((await db.select().from(classPacks))[0].joined).toBe(1);
});

test("what is behind a code does not say whose it is, and is a copy from when it was shared", async () => {
  const { id, pack } = await share();
  await db.update(templates).set({ name: "Changed" }).where(eq(templates.id, id));
  expect(await findClassPack(db, pack.code)).toEqual({ name: "Chem 101", formats: [FORMAT] });
});

test("a stopped code does nothing, and classmates keep what they added", async () => {
  const { pack } = await share();
  signInAs(ben);
  expect(await stopSharing({ id: pack.id })).toEqual(REFUSED);
  await joinClassPack({ code: pack.code });
  signInAs(ana);
  expect(await stopSharing({ id: pack.id })).toEqual({});
  expect(await joinClassPack({ code: pack.code })).toEqual(REFUSED);
  expect(await formatsOf(ben)).toHaveLength(1);
});

test("only the user's own formats can be shared", async () => {
  const { id } = await share();
  signInAs(ben);
  expect(await shareClassPack({ name: "x", formatIds: [id] })).toEqual(REFUSED);
  expect(await shareClassPack({ name: "x", formatIds: [] })).toEqual(REFUSED);
  expect(await db.$count(classPacks)).toBe(1);
});

test("every starting format can be shared", async () => {
  const rows = await db
    .insert(templates)
    .values(formatsOfPacks(["education", "it"]).map((format) => ({ ownerId: ana.id, ...format })))
    .returning();
  for (const { id, name } of rows) {
    // One at a time, and the code stopped after, to stay under the limits.
    expect(await shareClassPack({ name: "x", formatIds: [id] }), name).toEqual({});
    await db.delete(classPacks);
  }
});

test("formats written past the app are not added", async () => {
  const code = makeCode();
  await asUser(db, ana.id, (tx) =>
    tx.insert(classPacks).values({ ownerId: ana.id, name: "x", code, formats: [{ name: "x" } as never] }),
  );
  signInAs(ben);
  expect(await joinClassPack({ code })).toEqual(REFUSED);
  expect(await formatsOf(ben)).toEqual([]);
});

test("users reach only their own codes, and cannot change one", async () => {
  await share();
  const denied = expect.objectContaining({ cause: expect.objectContaining({ code: "42501" }) });
  expect(await asUser(db, ben.id, (tx) => tx.select().from(classPacks))).toEqual([]);
  expect(await asUser(db, ben.id, (tx) => tx.delete(classPacks).returning())).toEqual([]);
  await expect(
    asUser(db, ben.id, (tx) =>
      tx.insert(classPacks).values({ ownerId: ana.id, name: "x", code: makeCode(), formats: [FORMAT] }),
    ),
  ).rejects.toEqual(denied);
  await expect(
    asUser(db, ana.id, (tx) => tx.update(classPacks).set({ joined: 9 })),
  ).rejects.toEqual(denied);
  await expect(asUser(db, ana.id, (tx) => tx.execute(sql`truncate class_packs`))).rejects.toEqual(denied);
});

test("typed courses are counted together, and a request is for one course", async () => {
  const pick = (user: User, courseName: string | null, course = "other") =>
    asUser(db, user.id, (tx) => startCourse(tx, user.id, { course, courseName }));
  await pick(ana, "BS  Tourism");
  await pick(ben, " bs tourism");
  await db.update(profiles).set({ packRequestedAt: new Date() }).where(eq(profiles.ownerId, ana.id));
  await pick(ana, "BS  Tourism");
  expect(await countTypedCourses(db)).toEqual([{ name: "bs tourism", people: 2, asked: 1 }]);
  await pick(ana, "BS Nursing");
  await pick(ben, null, "it");
  expect(await countTypedCourses(db)).toEqual([{ name: "bs nursing", people: 1, asked: 0 }]);
});
