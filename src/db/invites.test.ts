import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { formatsOfPacks } from "../lib/template-sections";
import { asUser, type Db } from "./as-user";
import { startCourse } from "./course";
import {
  closeInvite,
  createInvite,
  hasSeat,
  listInvites,
  normalizeCode,
  showCode,
  takeSeat,
} from "./invites";
import { inviteUses, profiles, templates } from "./schema";
import { setUpAccount } from "./starter-data";
import { addUser, createTestDb } from "./test-db";

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const kindsOf = async (ownerId: string) =>
  (await db.select().from(templates).where(eq(templates.ownerId, ownerId)))
    .map(({ kind }) => kind)
    .sort();
const kindsIn = (...packs: string[]) =>
  formatsOfPacks(packs)
    .map(({ kind }) => kind)
    .sort();
const profileOf = async (ownerId: string) =>
  (await db.select().from(profiles).where(eq(profiles.ownerId, ownerId)))[0];

test("a code matches however it is typed", async () => {
  const code = await createInvite(db, { seats: 1 });
  expect(code).toMatch(/^[A-Z2-9]{10}$/);
  expect(showCode(code)).toMatch(/^.{5}-.{5}$/);
  expect(normalizeCode(` ${showCode(code).toLowerCase()} `)).toBe(code);
});

test("a code lets in as many people as it has seats, also when they come at once", async () => {
  const code = await createInvite(db, { seats: 2 });
  const people = await Promise.all(
    ["a", "b", "c"].map((name) => addUser(db, `${name}@example.com`)),
  );
  const joined = await Promise.all(people.map(({ id }) => takeSeat(db, id, showCode(code))));
  expect(joined.filter(Boolean)).toHaveLength(2);
  expect(await Promise.all(people.map(({ id }) => hasSeat(db, id)))).toEqual(joined);
  expect(await listInvites(db)).toContainEqual({ code, course: null, seats: 2, used: 2 });
});

test("a wrong, empty or closed code lets nobody in, and closing keeps who joined", async () => {
  const code = await createInvite(db, { seats: 5 });
  const early = await addUser(db, "early@example.com");
  const late = await addUser(db, "late@example.com");
  expect(await takeSeat(db, early.id, code)).toBe(true);
  expect(await closeInvite(db, showCode(code))).toBe(true);
  expect(await closeInvite(db, "WRONG")).toBe(false);
  for (const typed of [code, "WRONG", "", "' or 1=1"]) {
    expect(await takeSeat(db, late.id, typed)).toBe(false);
  }
  expect(await hasSeat(db, late.id)).toBe(false);
  expect(await hasSeat(db, early.id)).toBe(true);

  // How to shut someone out: README.md, "Remove someone".
  await db.delete(inviteUses).where(eq(inviteUses.ownerId, early.id));
  expect(await hasSeat(db, early.id)).toBe(false);
});

test("a code for a course gives its formats once, at the first sign-in", async () => {
  const code = await createInvite(db, { seats: 1, course: "it" });
  const user = await addUser(db, "course@example.com");
  await takeSeat(db, user.id, code);
  expect(await setUpAccount(db, user)).toEqual({ needsCourse: false });
  expect(await profileOf(user.id)).toMatchObject({ course: "it", courseName: null });
  expect(await kindsOf(user.id)).toEqual(kindsIn("it"));

  // A later sign-in must not undo a course picked since.
  await asUser(db, user.id, (tx) => startCourse(tx, user.id, { course: "education" }));
  await setUpAccount(db, user);
  expect((await profileOf(user.id)).course).toBe("education");
  expect(await kindsOf(user.id)).toEqual(kindsIn("it", "education"));
});

test("someone with no course is asked until they pick, and a second tap adds nothing", async () => {
  const user = await addUser(db, "picker@example.com");
  expect(await setUpAccount(db, user)).toEqual({ needsCourse: true });
  await asUser(db, user.id, (tx) =>
    tx
      .insert(templates)
      .values({ ownerId: user.id, name: "Mine", kind: "own", sections: [], rules: [] }),
  );
  expect(await setUpAccount(db, user)).toEqual({ needsCourse: true });

  const pick = () =>
    asUser(db, user.id, (tx) =>
      startCourse(tx, user.id, { course: "other", courseName: "Sample Course" }),
    );
  await Promise.all([pick(), pick()]);
  expect(await profileOf(user.id)).toMatchObject({
    course: "other",
    courseName: "Sample Course",
  });
  expect(await kindsOf(user.id)).toEqual([...kindsIn(), "own"].sort());
  expect(await setUpAccount(db, user)).toEqual({ needsCourse: false });
});

test("a course can only be changed on the user's own profile", async () => {
  const [ana, ben] = [await addUser(db, "ana@example.com"), await addUser(db, "ben@example.com")];
  await setUpAccount(db, ana);
  await setUpAccount(db, ben);
  expect(
    await asUser(db, ana.id, (tx) => startCourse(tx, ben.id, { course: "it" })),
  ).toEqual([]);
  expect((await profileOf(ben.id)).course).toBeNull();
  expect(await kindsOf(ben.id)).toEqual([]);
});
