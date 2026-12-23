import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import type { Db } from "./as-user";
import { canDeleteAccounts, removeAccount } from "./delete-account";
import { createInvite, takeSeat, makeCode } from "./invites";
import { takeOpenPlace } from "./open-places";
import { aiRequests, classPacks, inviteUses, items, profiles, spaces, starterData, studySetItems, studySets, tasks, templates, uploadLimits } from "./schema";
import { saveStarterData, setUpAccount } from "./starter-data";
import { addUser, createTestDb } from "./test-db";

let db: Db;
let close: () => Promise<void>;
type User = { id: string; email: string };
let ana: User;
let ben: User;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const rowsOf = async (result: Promise<unknown>) =>
  ((await result) as { rows: Record<string, unknown>[] }).rows;

// One row in every table that holds a user's rows. Add a new table here.
async function fill(user: User) {
  const ownerId = user.id;
  await db.insert(profiles).values({ ownerId, name: "Sample" }).onConflictDoNothing();
  const [space] = await db.insert(spaces).values({ ownerId, name: "Biology" }).returning();
  await db.insert(templates).values({ ownerId, name: "x", kind: "own", sections: [], rules: [] });
  await db.insert(tasks).values({ ownerId, spaceId: space.id, title: "x" });
  const [item] = await db
    .insert(items)
    .values([
      { ownerId, spaceId: space.id, title: "x", kind: "work" },
      { ownerId, spaceId: space.id, title: "x", kind: "file", filePath: `${ownerId}/a.pdf` },
    ])
    .returning();
  const [set] = await db.insert(studySets).values({ ownerId, spaceId: space.id, title: "x" }).returning();
  await db.insert(studySetItems).values({ ownerId, setId: set.id, itemId: item.id, position: 0 });
  await db.insert(aiRequests).values({ ownerId });
  await db
    .insert(classPacks)
    .values({ ownerId, name: "x", code: makeCode(), formats: [{ name: "x", sections: [], rules: [] }] });
  await db.insert(uploadLimits).values({ ownerId, maxBytes: 1 });
  await takeOpenPlace(db, ownerId, 100);
  await takeSeat(db, ownerId, await createInvite(db, { seats: 1 }));
}

// How many rows each table with an `owner_id` holds for this user.
async function counts(user: User): Promise<Record<string, number>> {
  const tables = await rowsOf(
    db.execute(sql`
      select c.table_name as name from information_schema.columns c
      join information_schema.tables t using (table_schema, table_name)
      where c.table_schema = 'public' and c.column_name = 'owner_id' and t.table_type = 'BASE TABLE'
      order by 1
    `),
  );
  const found: Record<string, number> = {};
  for (const { name } of tables) {
    const [{ count }] = await rowsOf(
      db.execute(
        sql`select count(*)::int as count from ${sql.identifier(String(name))} where owner_id = ${user.id}`,
      ),
    );
    found[String(name)] = Number(count);
  }
  return found;
}

const usersNamed = (email: string) =>
  rowsOf(db.execute(sql`select id from auth.users where email = ${email}`));

beforeEach(async () => {
  await db.execute(sql`delete from auth.users`);
  await db.delete(starterData);
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
  await fill(ana);
  await fill(ben);
});

test("the account's rows go in every table with an owner, and nobody else's do", async () => {
  // This fails for a new table until `fill` adds a row to it.
  const before = await counts(ben);
  expect(Object.values(before).every((count) => count > 0), JSON.stringify(before)).toBe(true);

  await removeAccount(db, ana);
  expect(Object.values(await counts(ana)).every((count) => count === 0)).toBe(true);
  expect(await usersNamed(ana.email)).toEqual([]);
  expect(await counts(ben)).toEqual(before);
  expect(await usersNamed(ben.email)).toHaveLength(1);
});

test("starter data goes too, claimed or not, so it is never handed out again", async () => {
  const person = (email: string) => ({ email, name: "Sample", spaces: [{ name: "Physics" }] });
  await saveStarterData(db, [person(ana.email), person(ben.email)], []);
  await setUpAccount(db, ana);
  await removeAccount(db, ana);
  expect((await db.select().from(starterData)).map(({ email }) => email)).toEqual([ben.email]);

  // Ben never claimed his.
  await removeAccount(db, { ...ben, email: "BEN@example.com" });
  expect(await db.$count(starterData)).toBe(0);

  // The same person again starts with an empty account.
  const again = await addUser(db, ana.email);
  expect(await setUpAccount(db, again)).toEqual({ needsCourse: true });
  expect(await db.$count(spaces, eq(spaces.ownerId, again.id))).toBe(0);
});

test("an invite seat opens again", async () => {
  const code = await createInvite(db, { seats: 1 });
  const cara = await addUser(db, "cara@example.com");
  const dan = await addUser(db, "dan@example.com");
  expect(await takeSeat(db, cara.id, code)).toBe(true);
  expect(await takeSeat(db, dan.id, code)).toBe(false);
  await removeAccount(db, cara);
  expect(await db.$count(inviteUses, eq(inviteUses.ownerId, cara.id))).toBe(0);
  expect(await takeSeat(db, dan.id, code)).toBe(true);
});

test("deleting twice does nothing the second time", async () => {
  await removeAccount(db, ana);
  await expect(removeAccount(db, ana)).resolves.toBeUndefined();
});

test("says whether this connection may delete accounts", async () => {
  expect(await canDeleteAccounts(db)).toBe(true);
  const asOther = db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('role', 'authenticated', true)`);
    return canDeleteAccounts(tx as unknown as Db);
  });
  expect(await asOther).toBe(false);
});
