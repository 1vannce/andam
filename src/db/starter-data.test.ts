import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { asUser, type Db } from "./as-user";
import { readAllRows } from "./export-rows";
import { profiles, spaces, starterData, tasks, templates } from "./schema";
import { readSeedFiles } from "./seed-files";
import { saveStarterData, setUpAccount } from "./starter-data";
import { addUser, createTestDb } from "./test-db";

const { templates: starterTemplates } = readSeedFiles();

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
  expect(rows.spaces.map((s) => [s.name, s.kind])).toEqual([
    ["Sample Biology", "subject"],
    ["Sample Physics", "subject"],
  ]);
  expect(rows.templates.map((t) => t.kind)).toEqual([
    "lab-worksheet",
    "physics-solution",
  ]);
  expect(rows.templates[0].sections).toEqual(starterTemplates[0].sections);
  expect(rows.templates[0].rules).toEqual(starterTemplates[0].rules);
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
  expect(rows.templates).toHaveLength(2);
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
  });
  const user = await addUser(db, "twice-a@example.com");
  await setUpAccount(db, user);

  const edited = people.map((p) => ({ ...p, name: "Edited" }));
  expect(await saveStarterData(db, edited, starterTemplates)).toEqual({
    saved: 1,
    alreadyClaimed: 1,
  });
  expect(await db.$count(starterData)).toBe(before + 2);

  // Signing in again after the second seed adds nothing to the claimed account.
  await setUpAccount(db, user);
  const rows = await ownRows(user.id);
  expect(rows.spaces).toHaveLength(2);
  expect(rows.templates).toHaveLength(2);
  expect(rows.profiles[0].name).toBe("Sample");

  // The unclaimed person gets the newer data.
  const later = await addUser(db, "twice-b@example.com");
  await setUpAccount(db, later);
  expect((await ownRows(later.id)).profiles[0].name).toBe("Edited");
});

test("the export has every table and every user's rows", async () => {
  const user = await addUser(db, "export@example.com");
  await setUpAccount(db, user);
  await asUser(db, user.id, (tx) =>
    tx.insert(tasks).values({ ownerId: user.id, title: "Sample task" }),
  );

  const rows = await readAllRows(db);
  expect(Object.keys(rows).sort()).toEqual([
    "items",
    "profiles",
    "spaces",
    "starter_data",
    "tasks",
    "templates",
  ]);
  expect(rows.tasks).toHaveLength(await db.$count(tasks));
  expect(rows.profiles).toHaveLength(await db.$count(profiles));
  expect(rows.profiles.length).toBeGreaterThan(1);
});
