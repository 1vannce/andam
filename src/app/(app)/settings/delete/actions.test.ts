import { sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { deleteOwnAccount, queryAsUser } from "@/db";
import { asUser, type Db } from "@/db/as-user";
import { canDeleteAccounts, removeAccount } from "@/db/delete-account";
import { items, profiles } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { createSessionClient, requireUser } from "@/lib/session";
import { deleteAccount } from "./actions";

// The real action, deletion and row level security, with a stand-in for Storage's API.
vi.mock("next/headers");
vi.mock("@/lib/session");
vi.mock("@/db/owner", () => ({ getDb: () => db }));
vi.mock("@/db/delete-account", { spy: true });

type User = { id: string; email: string };
let db: Db;
let close: () => Promise<void>;
let ana: User;
let ben: User;
const remove = vi.fn();
const signOut = vi.fn();
const cookie = { delete: vi.fn() };

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const path = (user: User, i: number) => `${user.id}/${String(i).padStart(4, "0")}.pdf`;
async function addFiles(user: User, count: number) {
  for (let i = 0; i < count; i++) {
    await db.execute(sql`insert into storage.objects (bucket_id, name) values ('uploads', ${path(user, i)})`);
  }
}
const filesOf = async (user: User) => {
  const { rows } = (await db.execute(
    sql`select name from storage.objects where starts_with(name, ${user.id})`,
  )) as unknown as { rows: unknown[] };
  return rows.length;
};
const accounts = async () => {
  const { rows } = (await db.execute(sql`select email from auth.users order by email`)) as unknown as {
    rows: { email: string }[];
  };
  return rows.map(({ email }) => email);
};

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  await db.execute(sql`delete from auth.users`);
  await db.execute(sql`delete from storage.objects`);
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
  await db.insert(profiles).values([{ ownerId: ana.id }, { ownerId: ben.id }]);
  await db.insert(items).values({ ownerId: ana.id, title: "x", kind: "file", filePath: path(ana, 0) });
  await addFiles(ana, 3);
  await addFiles(ben, 1);

  vi.mocked(requireUser).mockResolvedValue(ana);
  vi.mocked(cookies).mockResolvedValue(cookie as never);
  // Storage deletes as the user, under the bucket's own rules.
  remove.mockImplementation(async (names: string[]) => {
    await asUser(db, ana.id, (tx) => tx.execute(sql`delete from storage.objects where name in ${names}`));
    return { error: null };
  });
  signOut.mockResolvedValue({ error: null });
  vi.mocked(createSessionClient).mockResolvedValue({
    storage: { from: () => ({ remove }) },
    auth: { signOut },
  } as never);
});

test("deletes the files, the account and its cookies, and nothing of anyone else", async () => {
  expect(await deleteAccount({ word: " delete " })).toEqual({});
  expect(await accounts()).toEqual([ben.email]);
  expect([await filesOf(ana), await filesOf(ben)]).toEqual([0, 1]);
  expect(await db.$count(items)).toBe(0);
  expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(cookie.delete).toHaveBeenCalledTimes(3);
});

test("deletes more files than one call to Storage takes", async () => {
  await db.execute(sql`delete from storage.objects`);
  await addFiles(ana, 205);
  expect(await deleteAccount({ word: "DELETE" })).toEqual({});
  expect(await filesOf(ana)).toBe(0);
  expect(remove).toHaveBeenCalledTimes(3);
});

test.each(["", "yes", "DELETED", undefined])("the wrong word %j deletes nothing", async (word) => {
  expect(await deleteAccount({ word: word as string })).toEqual({ error: expect.any(String) });
  expect(remove).not.toHaveBeenCalled();
  expect(await accounts()).toEqual([ana.email, ben.email]);
});

test("the account stays when Storage fails, or keeps a file", async () => {
  remove.mockResolvedValue({ error: new Error("busy") });
  expect(await deleteAccount({ word: "DELETE" })).toEqual({ error: expect.any(String) });
  remove.mockResolvedValue({ error: null });
  expect(await deleteAccount({ word: "DELETE" })).toEqual({ error: expect.any(String) });
  expect(await accounts()).toEqual([ana.email, ben.email]);
  expect(removeAccount).not.toHaveBeenCalled();
  expect(signOut).not.toHaveBeenCalled();
});

test("no file is deleted when the database would refuse to delete the account", async () => {
  vi.mocked(canDeleteAccounts).mockResolvedValueOnce(false);
  expect(await deleteAccount({ word: "DELETE" })).toEqual({ error: expect.any(String) });
  expect(await filesOf(ana)).toBe(3);
  expect(await accounts()).toEqual([ana.email, ben.email]);
});

test("a signed-out call deletes nothing", async () => {
  vi.mocked(requireUser).mockRejectedValue(new Error("NEXT_REDIRECT"));
  await expect(deleteAccount({ word: "DELETE" })).rejects.toThrow();
  await expect(deleteOwnAccount(async () => {})).rejects.toThrow();
  await expect(queryAsUser(async () => {})).rejects.toThrow();
  expect(await accounts()).toEqual([ana.email, ben.email]);
});

test("a failed sign-out does not hide that the account is gone", async () => {
  signOut.mockRejectedValue(new Error("offline"));
  expect(await deleteAccount({ word: "DELETE" })).toEqual({});
  expect(await accounts()).toEqual([ben.email]);
});
