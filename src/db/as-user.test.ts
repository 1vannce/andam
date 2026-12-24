import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { asUser, type Db, type Tx } from "./as-user";
import {
  inviteCodes,
  inviteUses,
  items,
  profiles,
  classPacks,
  spaces,
  starterData,
  studySetItems,
  studySets,
  tasks,
  templates,
} from "./schema";
import { addUser, createTestDb } from "./test-db";

let db: Db;
let close: () => Promise<void>;
let ana: { id: string };
let ben: { id: string };

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const rowsFor = (ownerId: string, title: string) => [
  { table: profiles, values: { ownerId, name: title } },
  { table: spaces, values: { ownerId, name: title } },
  {
    table: templates,
    values: { ownerId, name: title, kind: "k", sections: [], rules: [] },
  },
  { table: tasks, values: { ownerId, title } },
  { table: items, values: { ownerId, title, kind: "work" } },
  { table: studySets, values: { ownerId, title } },
];

// Ben owns one row in every table before each test.
beforeEach(async () => {
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
  // Both were let in, so the app made them a profile.
  await db.insert(profiles).values({ ownerId: ana.id, name: "Ana's" });
  for (const { table, values } of rowsFor(ben.id, "Ben's")) {
    await db.insert(table).values(values as never);
  }
});

const failsWith = (code: string) =>
  expect.objectContaining({ cause: expect.objectContaining({ code }) });
const RLS_OR_GRANT_DENIED = "42501";
const FOREIGN_KEY_FAILED = "23503";
const CHECK_FAILED = "23514";

describe.each([
  ["profiles", 0],
  ["spaces", 1],
  ["templates", 2],
  ["tasks", 3],
  ["items", 4],
  ["study_sets", 5],
])("%s", (_name, position) => {
  const row = (ownerId: string) => rowsFor(ownerId, "Ana's")[position];
  // Only the app may add a profile, as the database owner.
  const addOwn = async (tx: Tx) => {
    const { table, values } = row(ana.id);
    if (table !== profiles) await tx.insert(table).values(values as never);
  };

  test("a user can add, read, change and delete their own rows", async () => {
    const { table } = row(ana.id);
    const result = await asUser(db, ana.id, async (tx) => {
      await addOwn(tx);
      const read = await tx.select().from(table);
      const changed = await tx
        .update(table)
        .set({ updatedAt: new Date() })
        .returning();
      const deleted = await tx.delete(table).returning();
      return [read.length, changed.length, deleted.length];
    });
    expect(result).toEqual([1, 1, 1]);
  });

  test("a user cannot read, change or delete another user's rows", async () => {
    const { table } = row(ana.id);
    const bens = eq(table.ownerId, ben.id);
    const result = await asUser(db, ana.id, async (tx) => [
      await tx.select().from(table).where(bens),
      await tx.update(table).set({ updatedAt: new Date() }).where(bens).returning(),
      await tx.delete(table).where(bens).returning(),
    ]);
    expect(result).toEqual([[], [], []]);
    expect(await db.$count(table, eq(table.ownerId, ben.id))).toBe(1);
  });

  test("a user cannot add a row for someone else", async () => {
    const { table, values } = row(ben.id);
    await db.delete(table).where(eq(table.ownerId, ben.id));
    await expect(
      asUser(db, ana.id, (tx) => tx.insert(table).values(values as never)),
    ).rejects.toEqual(failsWith(RLS_OR_GRANT_DENIED));
  });

  test("a user cannot give their row to someone else", async () => {
    const { table } = row(ana.id);
    await db.delete(table).where(eq(table.ownerId, ben.id));
    await expect(
      asUser(db, ana.id, async (tx) => {
        await addOwn(tx);
        await tx.update(table).set({ ownerId: ben.id });
      }),
    ).rejects.toEqual(failsWith(RLS_OR_GRANT_DENIED));
  });

  test("truncate, which skips row level security, is not allowed", async () => {
    const { table } = row(ana.id);
    await expect(
      asUser(db, ana.id, (tx) => tx.execute(sql`truncate ${table} cascade`)),
    ).rejects.toEqual(failsWith(RLS_OR_GRANT_DENIED));
  });
});

// Anyone with a Google account can get a session from Supabase Auth and call the database's
// API past the app, where the allowlist is.
test("someone the app never let in can save nothing", async () => {
  const cara = await addUser(db, "cara@example.com");
  const saves = [
    ...rowsFor(cara.id, "Cara's").filter(({ table }) => table !== profiles),
    {
      table: classPacks,
      values: { ownerId: cara.id, code: "ABCDEFGHJK", name: "x", formats: [{}] },
    },
  ];
  expect(saves).toHaveLength(6);
  for (const { table, values } of saves) {
    const save = () => asUser(db, cara.id, (tx) => tx.insert(table).values(values as never));
    await expect(save()).rejects.toEqual(failsWith(RLS_OR_GRANT_DENIED));
    // A row from before their profile went cannot grow either.
    await db.insert(table).values(values as never);
    if (table !== classPacks) {
      await expect(
        asUser(db, cara.id, (tx) => tx.update(table).set({ updatedAt: new Date() })),
      ).rejects.toEqual(failsWith(RLS_OR_GRANT_DENIED));
    }
    await db.delete(table).where(eq(table.ownerId, cara.id));
  }
  await db.insert(profiles).values({ ownerId: cara.id });
  for (const { table, values } of saves) {
    await asUser(db, cara.id, (tx) => tx.insert(table).values(values as never));
  }
});

test("a user cannot make their own profile, which would open Storage to them", async () => {
  await db.delete(profiles).where(eq(profiles.ownerId, ana.id));
  await expect(
    asUser(db, ana.id, (tx) => tx.insert(profiles).values({ ownerId: ana.id })),
  ).rejects.toEqual(failsWith(RLS_OR_GRANT_DENIED));
});

test("a task or an item cannot point at another user's space", async () => {
  const [bens] = await db.select().from(spaces).where(eq(spaces.ownerId, ben.id));
  const values = { ownerId: ana.id, spaceId: bens.id, title: "x" };
  await expect(
    asUser(db, ana.id, (tx) => tx.insert(tasks).values(values)),
  ).rejects.toEqual(failsWith(FOREIGN_KEY_FAILED));
  await expect(
    asUser(db, ana.id, (tx) => tx.insert(items).values({ ...values, kind: "work" })),
  ).rejects.toEqual(failsWith(FOREIGN_KEY_FAILED));
  await expect(
    asUser(db, ana.id, (tx) => tx.insert(studySets).values(values)),
  ).rejects.toEqual(failsWith(FOREIGN_KEY_FAILED));
});

describe("what is in a study set", () => {
  const setOf = async (user: { id: string }) =>
    (await db.select().from(studySets).where(eq(studySets.ownerId, user.id)))[0].id;
  const itemOf = async (user: { id: string }) =>
    (await db.select().from(items).where(eq(items.ownerId, user.id)))[0].id;
  const link = (as: { id: string }, ownerId: string, setId: string, itemId: string) =>
    asUser(db, as.id, (tx) =>
      tx.insert(studySetItems).values({ ownerId, setId, itemId, position: 0 }),
    );

  beforeEach(async () => {
    await db.insert(studySets).values({ ownerId: ana.id, title: "Ana's" });
    await db.insert(items).values({ ownerId: ana.id, title: "Ana's", kind: "work" });
  });

  test("a user links only their own things to their own sets", async () => {
    await link(ana, ana.id, await setOf(ana), await itemOf(ana));
    for (const [set, item] of [
      [ana, ben],
      [ben, ana],
      [ben, ben],
    ]) {
      await expect(link(ana, ana.id, await setOf(set), await itemOf(item))).rejects.toEqual(
        failsWith(FOREIGN_KEY_FAILED),
      );
    }
    await expect(link(ana, ben.id, await setOf(ben), await itemOf(ben))).rejects.toEqual(
      failsWith(RLS_OR_GRANT_DENIED),
    );
  });

  test("a user cannot read, change or delete another user's links", async () => {
    await link(ben, ben.id, await setOf(ben), await itemOf(ben));
    const result = await asUser(db, ana.id, async (tx) => [
      await tx.select().from(studySetItems),
      await tx.update(studySetItems).set({ position: 5 }).returning(),
      await tx.delete(studySetItems).returning(),
    ]);
    expect(result).toEqual([[], [], []]);
    expect(await db.$count(studySetItems, eq(studySetItems.ownerId, ben.id))).toBe(1);
  });

  test("deleting the set or the thing takes away only the link", async () => {
    await link(ana, ana.id, await setOf(ana), await itemOf(ana));
    await asUser(db, ana.id, (tx) => tx.delete(studySets));
    expect(await db.$count(studySetItems, eq(studySetItems.ownerId, ana.id))).toBe(0);
    expect(await db.$count(items, eq(items.ownerId, ana.id))).toBe(1);

    await db.insert(studySets).values({ ownerId: ana.id, title: "Again" });
    await link(ana, ana.id, await setOf(ana), await itemOf(ana));
    await asUser(db, ana.id, (tx) => tx.delete(items));
    expect(await db.$count(studySetItems, eq(studySetItems.ownerId, ana.id))).toBe(0);
    expect(await db.$count(studySets, eq(studySets.ownerId, ana.id))).toBe(1);
  });

  test("someone the app never let in can link nothing", async () => {
    const [set, item] = [await setOf(ana), await itemOf(ana)];
    await db.delete(profiles).where(eq(profiles.ownerId, ana.id));
    await expect(link(ana, ana.id, set, item)).rejects.toEqual(failsWith(RLS_OR_GRANT_DENIED));
  });
});

test("a space with items cannot be deleted, but deleting the account removes both", async () => {
  const [space] = await db.select().from(spaces).where(eq(spaces.ownerId, ben.id));
  await db.update(items).set({ spaceId: space.id }).where(eq(items.ownerId, ben.id));
  await expect(
    asUser(db, ben.id, (tx) => tx.delete(spaces)),
  ).rejects.toEqual(failsWith(FOREIGN_KEY_FAILED));

  await db.execute(sql`delete from auth.users where id = ${ben.id}`);
  expect(await db.$count(items, eq(items.ownerId, ben.id))).toBe(0);
  expect(await db.$count(spaces, eq(spaces.ownerId, ben.id))).toBe(0);
});

test("a file is an upload or a Drive link, never both, and other items are neither", async () => {
  const add = (values: Partial<typeof items.$inferInsert>) =>
    asUser(db, ana.id, (tx) =>
      tx.insert(items).values({ ownerId: ana.id, title: "x", kind: "file", ...values }),
    );
  for (const values of [
    { driveId: "abc", filePath: `${ana.id}/both.pdf` },
    { driveId: "abc", kind: "work" as const },
    { driveId: "" },
    { driveId: "a/../b?c" },
  ]) {
    await expect(add(values), JSON.stringify(values)).rejects.toEqual(failsWith(CHECK_FAILED));
  }
  await add({ driveId: "1aB_-z" });
});

test("a file item needs a path in the owner's own folder, and other items have none", async () => {
  const add = (kind: "work" | "file", filePath: string | null) =>
    asUser(db, ana.id, (tx) =>
      tx.insert(items).values({ ownerId: ana.id, title: "x", kind, filePath }),
    );
  for (const [kind, path] of [
    ["file", null],
    ["work", `${ana.id}/a.pdf`],
    ["file", `${ben.id}/a.pdf`],
    ["file", `${ana.id}a.pdf`],
    ["file", "a.pdf"],
  ] as const) {
    await expect(add(kind, path), `${kind} ${path}`).rejects.toEqual(
      failsWith(CHECK_FAILED),
    );
  }
  await add("file", `${ana.id}/a.pdf`);
  await expect(add("file", `${ana.id}/a.pdf`)).rejects.toEqual(failsWith("23505"));
});

test.each([
  ["theme", sql`update profiles set theme = 'x'`],
  ["mode", sql`update profiles set mode = 'x'`],
  ["status", sql`update tasks set status = 'x'`],
  ["kind of item", sql`update items set kind = 'x'`],
])("the database refuses an unknown %s", async (_name, query) => {
  await expect(
    asUser(db, ben.id, (tx) => tx.execute(query)),
  ).rejects.toEqual(failsWith(CHECK_FAILED));
});

test("users cannot touch starter data", async () => {
  await expect(
    asUser(db, ana.id, (tx) => tx.select().from(starterData)),
  ).rejects.toEqual(failsWith(RLS_OR_GRANT_DENIED));
});

test("users cannot read invite codes, or let themselves or others in", async () => {
  await db
    .insert(inviteCodes)
    .values({ code: "OPEN", seats: 5 })
    .onConflictDoNothing();
  for (const query of [
    (tx: Tx) => tx.select().from(inviteCodes),
    (tx: Tx) => tx.select().from(inviteUses),
    (tx: Tx) => tx.insert(inviteUses).values({ ownerId: ana.id, code: "OPEN" }),
    (tx: Tx) => tx.insert(inviteCodes).values({ code: "MINE", seats: 5 }),
    (tx: Tx) => tx.update(inviteCodes).set({ seats: 100 }),
  ]) {
    await expect(asUser(db, ana.id, async (tx) => query(tx))).rejects.toEqual(
      failsWith(RLS_OR_GRANT_DENIED),
    );
  }
});

test("an empty user ID is refused", async () => {
  await expect(
    asUser(db, "", (tx) => tx.select().from(spaces)),
  ).rejects.toEqual(failsWith("22P02"));
});

test("the connection goes back to the owner after success and after an error", async () => {
  const state = async () =>
    (
      (await db.execute(
        sql`select current_user as role, auth.uid() as uid`,
      )) as unknown as { rows: unknown[] }
    ).rows[0];
  const before = await state();
  expect(before).toEqual({ role: "postgres", uid: null });

  await asUser(db, ana.id, (tx) => tx.select().from(spaces));
  expect(await state()).toEqual(before);

  await expect(
    asUser(db, ana.id, () => Promise.reject(new Error("stop"))),
  ).rejects.toThrow("stop");
  expect(await state()).toEqual(before);
});

test("only signed-in users have grants, and only the ones needed", async () => {
  const { rows } = (await db.execute(sql`
    select grantee, table_name, string_agg(privilege_type, ',' order by privilege_type) as privileges
    from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')
    group by 1, 2 order by 2
  `)) as unknown as { rows: unknown[] };
  // A turn of the daily AI limit can be counted, never added past the app or taken back.
  const privileges: Record<string, string> = {
    ai_requests: "SELECT",
    // Only the app counts who joined.
    class_packs: "DELETE,INSERT,SELECT",
    profiles: "DELETE,SELECT,UPDATE",
  };
  // The list above leaves out grants on single columns.
  const { rows: columns } = (await db.execute(sql`
    select 1 from information_schema.role_column_grants
    where table_name = 'ai_requests' and grantee <> 'postgres' and privilege_type <> 'SELECT'
  `)) as unknown as { rows: unknown[] };
  expect(columns).toEqual([]);
  expect(rows).toEqual(
    [
      "ai_requests",
      "class_packs",
      "items",
      "profiles",
      "spaces",
      "study_set_items",
      "study_sets",
      "tasks",
      "templates",
    ].map(
      (table_name) => ({
        grantee: "authenticated",
        table_name,
        privileges: privileges[table_name] ?? "DELETE,INSERT,SELECT,UPDATE",
      }),
    ),
  );
});
