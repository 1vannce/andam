import { sql, type SQL } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { asUser, type Db } from "./as-user";
import { uploadLimits } from "./schema";
import { setUpAccount } from "./starter-data";
import { USUAL_LIMIT } from "../lib/files";
import { addUser, createTestDb } from "./test-db";
import { countUploadLimits, readUploadSpace, setUploadLimit } from "./upload-limits";

// Storage checks these rules on `storage.objects` for every call, whoever makes it.

let db: Db;
let close: () => Promise<void>;
let ana: { id: string; email: string };
let ben: { id: string; email: string };

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

beforeEach(async () => {
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
  await setUpAccount(db, ana);
  await setUpAccount(db, ben);
  await db.execute(add(`${ben.id}/ben.pdf`));
});

// No `returning` here: it would make the read rule refuse too, and hide a weak insert rule.
const add = (name: string, bucket = "uploads") =>
  sql`insert into storage.objects (bucket_id, name) values (${bucket}, ${name})`;

const rowsOf = async (result: Promise<unknown>) =>
  ((await result) as { rows: Record<string, unknown>[] }).rows;
const run = (user: { id: string }, query: SQL) =>
  rowsOf(asUser(db, user.id, (tx) => tx.execute(query)));
const namesIn = async (folder: string) =>
  (
    await rowsOf(
      db.execute(
        sql`select name from storage.objects where starts_with(name, ${folder}) order by name`,
      ),
    )
  ).map((row) => row.name);

const DENIED = expect.objectContaining({
  cause: expect.objectContaining({ code: "42501" }),
});

test("the bucket is private, with a size limit and a list of types", async () => {
  const rows = await rowsOf(db.execute(sql`select * from storage.buckets`));
  expect(rows).toEqual([
    {
      id: "uploads",
      name: "uploads",
      public: false,
      file_size_limit: 26_214_400,
      allowed_mime_types: [
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif",
        "image/heic",
        "image/heif",
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.ms-powerpoint",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      ],
    },
  ]);
});

test("a user can add, list, rename and delete files in their own folder", async () => {
  await run(ana, add(`${ana.id}/a.pdf`));
  await run(ana, add(`${ana.id}/space/b.pdf`));
  // Only Ana's, though Ben has a file too.
  expect(await run(ana, sql`select name from storage.objects`)).toHaveLength(2);
  await run(
    ana,
    sql`update storage.objects set name = ${`${ana.id}/c.pdf`} where name = ${`${ana.id}/a.pdf`}`,
  );
  expect(await namesIn(ana.id)).toEqual([`${ana.id}/c.pdf`, `${ana.id}/space/b.pdf`]);
  await run(ana, sql`delete from storage.objects`);
  expect(await namesIn(ana.id)).toEqual([]);
  expect(await namesIn(ben.id)).toEqual([`${ben.id}/ben.pdf`]);
});

test("a user cannot read, change or delete another user's files", async () => {
  const bens = sql`name = ${`${ben.id}/ben.pdf`}`;
  expect(await run(ana, sql`select name from storage.objects where ${bens}`)).toEqual([]);
  expect(
    await run(
      ana,
      sql`update storage.objects set name = ${`${ana.id}/mine.pdf`} where ${bens} returning name`,
    ),
  ).toEqual([]);
  expect(
    await run(ana, sql`delete from storage.objects where ${bens} returning name`),
  ).toEqual([]);
  expect(await namesIn(ben.id)).toEqual([`${ben.id}/ben.pdf`]);
});

test("a user cannot add or move a file outside their own folder", async () => {
  const outside = [
    `${ben.id}/a.pdf`,
    `${ana.id}x/a.pdf`,
    `${ana.id}`,
    `/${ana.id}/a.pdf`,
    `x/${ana.id}/a.pdf`,
    "a.pdf",
  ];
  await run(ana, add(`${ana.id}/a.pdf`));
  for (const name of outside) {
    await expect(run(ana, add(name)), name).rejects.toEqual(DENIED);
    await expect(
      run(ana, sql`update storage.objects set name = ${name}`),
      name,
    ).rejects.toEqual(DENIED);
  }
  expect(await namesIn(ana.id)).toEqual([`${ana.id}/a.pdf`]);
});

test("the rules open only this bucket", async () => {
  await db.execute(
    sql`insert into storage.buckets (id, name) values ('other', 'other') on conflict do nothing`,
  );
  await expect(run(ana, add(`${ana.id}/a.pdf`, "other"))).rejects.toEqual(DENIED);
  await db.execute(add(`${ana.id}/a.pdf`, "other"));
  expect(await run(ana, sql`select name from storage.objects`)).toEqual([]);
  await db.execute(sql`delete from storage.objects where bucket_id = 'other'`);
});

// Anyone with a Google account can sign in to Supabase Auth, past the app and its allowlist.
describe("a signed-in user the app never let in", () => {
  let stranger: { id: string };
  beforeEach(async () => {
    stranger = await addUser(db, "stranger@example.com");
  });

  test("cannot add a file, not even in a folder with their own ID", async () => {
    await expect(run(stranger, add(`${stranger.id}/a.pdf`))).rejects.toEqual(DENIED);
  });

  test("cannot read, change or delete one", async () => {
    await db.execute(add(`${stranger.id}/a.pdf`));
    for (const query of [
      sql`select name from storage.objects`,
      sql`update storage.objects set name = name returning name`,
      sql`delete from storage.objects returning name`,
    ]) {
      expect(await run(stranger, query)).toEqual([]);
    }
    expect(await namesIn(stranger.id)).toEqual([`${stranger.id}/a.pdf`]);
  });

  test("cannot get in by adding a profile", async () => {
    await expect(
      run(stranger, sql`insert into profiles (owner_id) values (${stranger.id})`),
    ).rejects.toEqual(DENIED);
  });
});

// Postgres also applies the read rule to most updates and deletes, so a missing check
// in those rules would not show above. With reads open, each has to hold by itself.
describe("the change and delete rules hold without the read rule", () => {
  beforeAll(async () => {
    await db.execute(
      sql`create policy open_reads on storage.objects for select to authenticated using (true)`,
    );
    await db.execute(
      sql`insert into storage.buckets (id, name) values ('second', 'second')`,
    );
  });
  afterAll(() => db.execute(sql`drop policy open_reads on storage.objects`));

  const changed = async (user: { id: string }, name: string) => {
    const where = sql`where name = ${name} returning name`;
    const results = [
      await run(user, sql`update storage.objects set name = name ${where}`),
      await run(user, sql`delete from storage.objects ${where}`),
    ];
    return results.map((rows) => rows.length);
  };

  test("for the user's own file", async () => {
    await db.execute(add(`${ana.id}/a.pdf`));
    expect(await changed(ana, `${ana.id}/a.pdf`)).toEqual([1, 1]);
  });

  test("for another user's file", async () => {
    expect(await changed(ana, `${ben.id}/ben.pdf`)).toEqual([0, 0]);
  });

  test("for a user the app never let in", async () => {
    const stranger = await addUser(db, "stranger@example.com");
    await db.execute(add(`${stranger.id}/a.pdf`));
    expect(await changed(stranger, `${stranger.id}/a.pdf`)).toEqual([0, 0]);
  });

  test("for another bucket", async () => {
    await db.execute(add(`${ana.id}/a.pdf`, "second"));
    expect(await changed(ana, `${ana.id}/a.pdf`)).toEqual([0, 0]);
  });

  test("for a move to another folder or bucket", async () => {
    await run(ana, add(`${ana.id}/a.pdf`));
    const own = sql`where name = ${`${ana.id}/a.pdf`}`;
    for (const change of [
      sql`name = ${`${ben.id}/a.pdf`}`,
      sql`bucket_id = 'second'`,
    ]) {
      await expect(
        run(ana, sql`update storage.objects set ${change} ${own}`),
      ).rejects.toEqual(DENIED);
    }
  });
});

test("a visitor who is not signed in reaches nothing", async () => {
  const asVisitor = (query: SQL) =>
    rowsOf(
      db.transaction(async (tx) => {
        await tx.execute(sql`set local role anon`);
        return tx.execute(query);
      }),
    );
  expect(await asVisitor(sql`select name from storage.objects`)).toEqual([]);
  await expect(asVisitor(add(`${ana.id}/a.pdf`))).rejects.toEqual(DENIED);
});

describe("the storage limit", () => {
  const MB = 1024 * 1024;
  const spaceOf = (user: { id: string }) => asUser(db, user.id, readUploadSpace);
  // What Storage does after a file arrives.
  const addSized = async (user: { id: string }, name: string, size: number) => {
    await run(user, add(`${user.id}/${name}`));
    await db.execute(
      sql`update storage.objects set metadata = ${`{"size":${size}}`}::jsonb where name = ${`${user.id}/${name}`}`,
    );
  };

  test("is the same in the app and the database, for someone with no row", async () => {
    expect(await spaceOf(ana)).toEqual({ used: 0, limit: USUAL_LIMIT });
  });

  test("stops a direct call at the limit, also one that replaces a file", async () => {
    await addSized(ana, "small.pdf", 10);
    await addSized(ana, "big.pdf", 30 * MB - 10);
    expect(await spaceOf(ana)).toEqual({ used: 30 * MB, limit: 30 * MB });
    await expect(run(ana, add(`${ana.id}/more.pdf`))).rejects.toEqual(DENIED);
    await expect(
      run(ana, sql`update storage.objects set created_at = now() where name = ${`${ana.id}/small.pdf`}`),
    ).rejects.toEqual(DENIED);
    // Ben still has room, and Ana's files still open and delete.
    await run(ben, add(`${ben.id}/more.pdf`));
    expect(await run(ana, sql`select name from storage.objects`)).toHaveLength(2);
    await run(ana, sql`delete from storage.objects where name = ${`${ana.id}/small.pdf`}`);
    await run(ana, add(`${ana.id}/more.pdf`));
  });

  test("can be set for one person, by email, and set back", async () => {
    await db.execute(sql`delete from auth.users where email = 'cara@example.com'`);
    const cara = await addUser(db, "cara@example.com");
    await setUpAccount(db, cara);
    expect(await setUploadLimit(db, " Cara@Example.com ", 300)).toBe(true);
    expect((await spaceOf(cara)).limit).toBe(300 * MB);
    expect((await spaceOf(ben)).limit).toBe(30 * MB);
    expect(await setUploadLimit(db, cara.email, 0)).toBe(true);
    await expect(run(cara, add(`${cara.id}/a.pdf`))).rejects.toEqual(DENIED);
    expect(await countUploadLimits(db)).toEqual([{ megabytes: 0, people: 1 }]);
    expect(await setUploadLimit(db, cara.email)).toBe(true);
    expect((await spaceOf(cara)).limit).toBe(30 * MB);
    expect(await setUploadLimit(db, "nobody@example.com", 5)).toBe(false);
  });

  test("cannot be read from the table or changed by a user", async () => {
    await db.insert(uploadLimits).values({ ownerId: ana.id, maxBytes: 1 });
    for (const query of [
      sql`select * from upload_limits`,
      sql`insert into upload_limits (owner_id, max_bytes) values (${ana.id}, 1)`,
      sql`update upload_limits set max_bytes = 999999999`,
      sql`delete from upload_limits`,
    ]) {
      await expect(run(ana, query)).rejects.toEqual(DENIED);
    }
  });

  test("someone who is not signed in can call neither function", async () => {
    for (const call of [sql`select public.upload_limit()`, sql`select public.uploads_used()`]) {
      await expect(
        db.transaction(async (tx) => {
          await tx.execute(sql`select set_config('role', 'anon', true)`);
          await tx.execute(call);
        }),
      ).rejects.toEqual(DENIED);
    }
  });
});
