import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { formatsOfPacks, STARTING_FORMATS } from "../lib/template-sections";
import { asUser, type Db } from "./as-user";
import { startCourse } from "./course";
import { readAllRows } from "./export-rows";
import { profiles, spaces, starterData, tasks, templates } from "./schema";
import { saveStarterData, setUpAccount } from "./starter-data";
import { addUser, createTestDb } from "./test-db";

// What a person with no `packs` gets.
const starterTemplates = formatsOfPacks(["education"]);

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const person = (email: string, name = "Sample") => ({
  email,
  name,
  theme: "pink" as const,
  welcomeMessage: "Hello",
  spaces: [{ name: "Sample Biology" }, { name: "Sample Physics" }],
});

const ownRows = (userId: string) =>
  asUser(db, userId, async (tx) => ({
    profiles: await tx.select().from(profiles),
    spaces: await tx.select().from(spaces),
    templates: await tx.select().from(templates),
  }));

test("the right email claims the data as its own rows", async () => {
  await saveStarterData(db, [person("claim@example.com")], starterTemplates);
  // Google can return the email in another case.
  const user = await addUser(db, " Claim@Example.com ");
  await setUpAccount(db, user);

  const rows = await ownRows(user.id);
  expect(rows.profiles).toEqual([
    expect.objectContaining({
      ownerId: user.id,
      name: "Sample",
      theme: "pink",
      mode: "system",
      welcomeMessage: "Hello",
    }),
  ]);
  // Each starting subject gets the next color, in order.
  expect(rows.spaces.map((s) => [s.name, s.kind, s.color])).toEqual([
    ["Sample Biology", "subject", "red"],
    ["Sample Physics", "subject", "orange"],
  ]);
  // Rows come back in no set order.
  expect(rows.templates.map((t) => t.kind).sort()).toEqual(
    [
      "lab-worksheet",
      "calculations",
      "lesson-plan",
      "module",
      "dlp-5e",
      "lesson-plan-ilaw",
      "simple-notes",
      "letter",
      "script",
      "reviewer",
      "quiz",
      "flashcards",
      "answer-cleanup",
      "teacher-test",
      "peer-rating",
      "research-outline",
      "consent-letter",
      "observation-log",
      "reflection-journal",
      "field-study-log",
      "practice-teaching-log",
    ].sort(),
  );
  const lab = rows.templates.find((t) => t.kind === "lab-worksheet")!;
  const starter = starterTemplates.find((t) => t.kind === "lab-worksheet")!;
  expect(lab.sections).toEqual(starter.sections);
  expect(lab.rules).toEqual(starter.rules);
});

test("each person gets the core pack and their own packs, Education if none is named", async () => {
  const kindsFor = async (email: string, packs?: string[]) => {
    await saveStarterData(db, [{ ...person(email), packs }], STARTING_FORMATS);
    const user = await addUser(db, email);
    await setUpAccount(db, user);
    return (await ownRows(user.id)).templates.map((t) => t.kind);
  };
  const it = await kindsFor("it@example.com", ["it"]);
  expect(it).toEqual(expect.arrayContaining(["reviewer", "networking-lab"]));
  expect(it).not.toContain("lesson-plan");
  const usual = await kindsFor("usual@example.com");
  expect(usual).toEqual(expect.arrayContaining(["reviewer", "lesson-plan"]));
  expect(usual).not.toContain("networking-lab");

  // A pack added later reaches an account that already claimed its data.
  await saveStarterData(
    db,
    [{ ...person("it@example.com"), packs: ["it", "education"] }],
    STARTING_FORMATS,
  );
  const [claim] = await db
    .select()
    .from(starterData)
    .where(eq(starterData.email, "it@example.com"));
  const kinds = (await ownRows(claim.claimedBy!)).templates.map((t) => t.kind);
  expect(kinds).toContain("lesson-plan");
  expect(new Set(kinds).size).toBe(kinds.length);
});

test("another email gets an empty profile and leaves the data waiting", async () => {
  await saveStarterData(db, [person("waiting@example.com")], starterTemplates);
  const other = await addUser(db, "other@example.com");
  await setUpAccount(db, other);

  const rows = await ownRows(other.id);
  expect(rows.spaces).toEqual([]);
  expect(rows.templates).toEqual([]);
  expect(rows.profiles).toEqual([
    expect.objectContaining({ name: null, welcomeMessage: null }),
  ]);
  const [waiting] = await db
    .select()
    .from(starterData)
    .where(eq(starterData.email, "waiting@example.com"));
  expect(waiting.claimedAt).toBeNull();
});

test("data is claimed once: later and repeated sign-ins change nothing", async () => {
  await saveStarterData(db, [person("once@example.com")], starterTemplates);
  const user = await addUser(db, "once@example.com");
  await Promise.all([setUpAccount(db, user), setUpAccount(db, user)]);
  await asUser(db, user.id, (tx) =>
    tx.update(profiles).set({ name: "My own name" }),
  );
  await setUpAccount(db, user);

  const rows = await ownRows(user.id);
  expect(rows.spaces).toHaveLength(2);
  expect(rows.templates).toHaveLength(starterTemplates.length);
  expect(rows.profiles[0].name).toBe("My own name");

  // A second account with the same email does not get a copy.
  const second = await addUser(db, "once@example.com");
  await setUpAccount(db, second);
  expect((await ownRows(second.id)).spaces).toEqual([]);
});

test("someone who signed in before the seed still gets their data", async () => {
  const user = await addUser(db, "early@example.com");
  await setUpAccount(db, user);
  await saveStarterData(db, [person("early@example.com")], starterTemplates);
  await setUpAccount(db, user);

  const rows = await ownRows(user.id);
  expect(rows.profiles).toEqual([
    expect.objectContaining({ name: "Sample", welcomeMessage: "Hello" }),
  ]);
  expect(rows.spaces).toHaveLength(2);
});

test("a late claim adds no second copy of the formats of a picked course", async () => {
  const user = await addUser(db, "picked@example.com");
  await setUpAccount(db, user);
  await asUser(db, user.id, (tx) => startCourse(tx, user.id, { course: "it" }));
  await saveStarterData(db, [person("picked@example.com")], starterTemplates);
  await setUpAccount(db, user);

  const kinds = (await ownRows(user.id)).templates.map((t) => t.kind);
  expect(kinds).toEqual(expect.arrayContaining(["networking-lab", "lesson-plan"]));
  expect(new Set(kinds).size).toBe(kinds.length);
});

test("a late claim keeps a profile the user already filled in", async () => {
  const user = await addUser(db, "named@example.com");
  await setUpAccount(db, user);
  await asUser(db, user.id, (tx) =>
    tx.update(profiles).set({ name: "My own name", theme: "green" }),
  );
  await saveStarterData(db, [person("named@example.com")], starterTemplates);
  await setUpAccount(db, user);

  const rows = await ownRows(user.id);
  expect(rows.profiles).toEqual([
    expect.objectContaining({ name: "My own name", theme: "green" }),
  ]);
  expect(rows.spaces).toHaveLength(2);
});

test("a failed claim leaves the data waiting", async () => {
  await saveStarterData(db, [person("retry@example.com")], starterTemplates);
  const missing = { id: crypto.randomUUID(), email: "retry@example.com" };
  await expect(setUpAccount(db, missing)).rejects.toThrow();

  const user = await addUser(db, "retry@example.com");
  await setUpAccount(db, user);
  expect((await ownRows(user.id)).spaces).toHaveLength(2);
});

test("running the seed twice makes no duplicates and keeps claimed data", async () => {
  const people = [person("twice-a@example.com"), person("twice-b@example.com")];
  const before = await db.$count(starterData);
  expect(await saveStarterData(db, people, starterTemplates)).toEqual({
    saved: 2,
    alreadyClaimed: 0,
    templatesAdded: 0,
  });
  const user = await addUser(db, "twice-a@example.com");
  await setUpAccount(db, user);

  const edited = people.map((p) => ({ ...p, name: "Edited" }));
  expect(await saveStarterData(db, edited, starterTemplates)).toEqual({
    saved: 1,
    alreadyClaimed: 1,
    templatesAdded: 0,
  });
  expect(await db.$count(starterData)).toBe(before + 2);

  // Signing in again after the second seed adds nothing to the claimed account.
  await setUpAccount(db, user);
  const rows = await ownRows(user.id);
  expect(rows.spaces).toHaveLength(2);
  expect(rows.templates).toHaveLength(starterTemplates.length);
  expect(rows.profiles[0].name).toBe("Sample");

  // The unclaimed person gets the newer data.
  const later = await addUser(db, "twice-b@example.com");
  await setUpAccount(db, later);
  expect((await ownRows(later.id)).profiles[0].name).toBe("Edited");
});

test("a claimed account gets only the kinds of template it does not have", async () => {
  const firstTwo = starterTemplates.slice(0, 2);
  const people = [person("grown@example.com")];
  await saveStarterData(db, people, firstTwo);
  const user = await addUser(db, "grown@example.com");
  await setUpAccount(db, user);
  await asUser(db, user.id, (tx) =>
    tx
      .update(templates)
      .set({ name: "My own worksheet", rules: ["My own rule"] })
      .where(eq(templates.kind, "lab-worksheet")),
  );
  // Someone else who has all of them must not count as this user having them.
  await saveStarterData(db, [person("full@example.com")], starterTemplates);
  const full = await addUser(db, "full@example.com");
  await setUpAccount(db, full);

  const before = await ownRows(user.id);
  const fullBefore = await ownRows(full.id);
  const [claimBefore] = await db
    .select()
    .from(starterData)
    .where(eq(starterData.email, "grown@example.com"));
  expect(before.templates).toHaveLength(2);

  const edited = [{ ...people[0], name: "Edited", spaces: [{ name: "New" }] }];
  expect(await saveStarterData(db, edited, starterTemplates)).toEqual({
    saved: 0,
    alreadyClaimed: 1,
    templatesAdded: starterTemplates.length - 2,
  });
  const after = await ownRows(user.id);
  expect(after.profiles).toEqual(before.profiles);
  expect(after.spaces).toEqual(before.spaces);
  // The rows that were there are the same in every column.
  expect(after.templates).toHaveLength(starterTemplates.length);
  expect(after.templates).toEqual(expect.arrayContaining(before.templates));
  const added = after.templates.filter(
    ({ id }) => !before.templates.some((template) => template.id === id),
  );
  expect(added).toEqual(
    expect.arrayContaining(
      starterTemplates.slice(2).map((template) => expect.objectContaining(template)),
    ),
  );
  expect(await ownRows(full.id)).toEqual(fullBefore);

  // Running it again adds nothing, and neither does the next sign-in.
  expect(await saveStarterData(db, edited, starterTemplates)).toMatchObject({
    templatesAdded: 0,
  });
  await setUpAccount(db, user);
  expect(await ownRows(user.id)).toEqual(after);
  const [claimAfter] = await db
    .select()
    .from(starterData)
    .where(eq(starterData.email, "grown@example.com"));
  expect(claimAfter).toEqual(claimBefore);
});

test("an account that is not claimed yet gets the new templates at first sign-in", async () => {
  const people = [person("later@example.com")];
  await saveStarterData(db, people, starterTemplates.slice(0, 2));
  expect(await saveStarterData(db, people, starterTemplates)).toEqual({
    saved: 1,
    alreadyClaimed: 0,
    templatesAdded: 0,
  });
  const user = await addUser(db, "later@example.com");
  await setUpAccount(db, user);
  // Rows come back in no set order.
  expect((await ownRows(user.id)).templates.map((t) => t.kind).sort()).toEqual(
    starterTemplates.map((t) => t.kind).sort(),
  );
});

test("the seed still runs when a claimed account was deleted", async () => {
  const people = [person("gone@example.com")];
  await saveStarterData(db, people, starterTemplates.slice(0, 2));
  const user = await addUser(db, "gone@example.com");
  await setUpAccount(db, user);
  await db.execute(sql`delete from auth.users where id = ${user.id}`);
  expect(await saveStarterData(db, people, starterTemplates)).toEqual({
    saved: 0,
    alreadyClaimed: 1,
    templatesAdded: 0,
  });
});

test("the export has every table and every user's rows", async () => {
  const user = await addUser(db, "export@example.com");
  await setUpAccount(db, user);
  await asUser(db, user.id, (tx) =>
    tx.insert(tasks).values({ ownerId: user.id, title: "Sample task" }),
  );

  const rows = await readAllRows(db);
  expect(Object.keys(rows).sort()).toEqual([
    "ai_past_requests",
    "ai_requests",
    "class_packs",
    "invite_codes",
    "invite_uses",
    "items",
    "open_places",
    "profiles",
    "spaces",
    "starter_data",
    "study_set_items",
    "study_sets",
    "tasks",
    "templates",
    "upload_limits",
  ]);
  expect(rows.tasks).toHaveLength(await db.$count(tasks));
  expect(rows.profiles).toHaveLength(await db.$count(profiles));
  expect(rows.profiles.length).toBeGreaterThan(1);
});

test("starter data saved before blank kinds still claims, in the new shape", async () => {
  // How the seed stored parts before blank kinds: only `leaveBlank`.
  const oldTemplates = starterTemplates.map((template) => ({
    ...template,
    sections: template.sections.map(({ title, instructions, blank }) => ({
      title,
      instructions,
      leaveBlank: blank === "result" || blank === "file",
    })),
  }));
  const { email, ...rest } = person("old-shape@example.com");
  await db.insert(starterData).values({ email, data: { ...rest, templates: oldTemplates } });

  const user = await addUser(db, email);
  await setUpAccount(db, user);
  const rows = await ownRows(user.id);
  // Rows come back in no set order.
  const byKind = (list: { kind: string; sections: unknown }[]) =>
    list
      .map(({ kind, sections }) => ({ kind, sections }))
      .sort((a, b) => a.kind.localeCompare(b.kind));
  expect(byKind(rows.templates)).toEqual(byKind(starterTemplates));
});
