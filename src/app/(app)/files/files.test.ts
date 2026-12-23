import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { queryAsUser } from "@/db";
import { asUser, type Db, type Tx } from "@/db/as-user";
import { items, profiles, spaces, uploadLimits } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { BUCKET, FILE_TYPES, MAX_BYTES, USUAL_LIMIT } from "@/lib/files";
import { createSessionClient, requireUser } from "@/lib/session";
import { addDriveFiles, deleteFile, dropUpload, finishUpload, startUpload } from "./actions";
import { GET } from "./[itemId]/route";

// The real actions and the real row level security, with a stand-in for Storage's API.
vi.mock("@/db");
vi.mock("@/lib/session");
vi.mock("next/cache");

type User = { id: string; email: string };
let db: Db;
let close: () => Promise<void>;
let ana: User;
let ben: User;
let spaceId: string;
let log: ReturnType<typeof vi.spyOn>;

const NO_ERROR = { data: null, error: null as object | null };
const storage = {
  createSignedUploadUrl: vi.fn(),
  createSignedUrl: vi.fn(),
  remove: vi.fn(),
};

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

beforeEach(async () => {
  vi.resetAllMocks();
  log = vi.spyOn(console, "error").mockImplementation(() => {});
  await db.execute(sql`delete from storage.objects`);
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
  await db.insert(profiles).values([{ ownerId: ana.id }, { ownerId: ben.id }]);
  spaceId = await addSpace(ana);

  // Storage works as the same user, on the one connection this database has.
  let open: Tx | undefined;
  const asAna = <T,>(query: (tx: Tx) => Promise<T>) =>
    asUser(db, ana.id, async (tx) => {
      open = tx;
      try {
        return await query(tx);
      } finally {
        open = undefined;
      }
    });
  vi.mocked(requireUser).mockResolvedValue(ana);
  vi.mocked(queryAsUser).mockImplementation(asAna);
  storage.createSignedUploadUrl.mockImplementation(async (path: string) => ({
    data: { signedUrl: `https://storage.example/${path}?token=x`, path },
    error: null,
  }));
  storage.createSignedUrl.mockImplementation(async (path: string) => ({
    data: { signedUrl: `https://storage.example/${path}?token=y` },
    error: null,
  }));
  storage.remove.mockImplementation(async (paths: string[]) => {
    const remove = (tx: Tx) =>
      tx.execute(sql`delete from storage.objects where name in ${paths}`);
    await (open ? remove(open) : asAna(remove));
    return NO_ERROR;
  });
  vi.mocked(createSessionClient).mockResolvedValue({
    storage: { from: () => storage },
  } as never);
});

async function addSpace(user: User) {
  const [row] = await db
    .insert(spaces)
    .values({ ownerId: user.id, name: "Biology" })
    .returning();
  return row.id;
}
const newPath = (user: User, ending = "pdf") =>
  `${user.id}/${crypto.randomUUID()}.${ending}`;
// What Storage does when a file arrives.
async function arrive(path: string, age = "0 minutes", size = 0) {
  await db.execute(sql`
    insert into storage.objects (bucket_id, name, created_at, metadata)
    values ('uploads', ${path}, now() - ${age}::interval, jsonb_build_object('size', ${size}::int))
  `);
  return path;
}
async function addFile(user: User, title = "Notes.pdf", ending = "pdf") {
  const filePath = await arrive(newPath(user, ending), "2 days");
  const [row] = await db
    .insert(items)
    .values({ ownerId: user.id, kind: "file", title, filePath })
    .returning();
  return { id: row.id, path: filePath };
}
const storedPaths = async () => {
  const { rows } = (await db.execute(
    sql`select name from storage.objects`,
  )) as unknown as { rows: { name: string }[] };
  return rows.map(({ name }) => name).sort();
};
const rowsOf = (user: User) => db.select().from(items).where(eq(items.ownerId, user.id));

const REFUSED = { error: expect.any(String) };

test("the app and the bucket allow the same types and size", async () => {
  const { rows } = (await db.execute(sql`
    select file_size_limit::int as size, allowed_mime_types as types
    from storage.buckets where id = ${BUCKET}
  `)) as unknown as { rows: { size: number; types: string[] }[] };
  expect(rows[0].size).toBe(MAX_BYTES);
  expect(new Set(rows[0].types)).toEqual(new Set(Object.values(FILE_TYPES)));
});

describe("adding a file", () => {
  test("gives an address in the user's own folder, then saves the row", async () => {
    const start = await startUpload({ extension: "pdf", size: 10 });
    expect(start.path).toMatch(new RegExp(`^${ana.id}/[0-9a-f-]{36}\\.pdf$`));
    const path = await arrive(start.path!);
    const finished = await finishUpload({ path, title: "Notes.pdf", spaceId });
    expect(finished).toEqual({ id: expect.any(String), space: { used: 0, limit: USUAL_LIMIT } });
    // The ID is the new row's, so a photo can be placed in saved work right away.
    expect(await rowsOf(ana)).toMatchObject([
      { id: finished.id, kind: "file", title: "Notes.pdf", filePath: path, spaceId },
    ]);
    expect(revalidatePath).toHaveBeenCalledOnce();
  });

  test.each([
    ["another type", { extension: "zip", size: 1 }],
    ["an empty file", { extension: "pdf", size: 0 }],
    ["a file over 25 MB", { extension: "pdf", size: 25 * 1024 * 1024 + 1 }],
  ])("%s gets no address", async (_case, input) => {
    expect(await startUpload(input as never)).toEqual(REFUSED);
    expect(storage.createSignedUploadUrl).not.toHaveBeenCalled();
  });

  test("reports when Storage does not answer", async () => {
    storage.createSignedUploadUrl.mockResolvedValue({ data: null, error: {} });
    expect(await startUpload({ extension: "pdf", size: 1 })).toEqual(REFUSED);
  });

  test("saves no row for a file that never arrived, or arrived long ago", async () => {
    const late = await arrive(newPath(ana), "40 minutes");
    for (const path of [newPath(ana), late]) {
      expect(await finishUpload({ path, title: "x", spaceId })).toEqual(REFUSED);
    }
    expect(await rowsOf(ana)).toEqual([]);
  });

  test("saves no row for another user's file, or in another user's Space", async () => {
    const path = await arrive(newPath(ben));
    expect(await finishUpload({ path, title: "x", spaceId })).toEqual(REFUSED);
    const own = await arrive(newPath(ana));
    const bensSpace = await addSpace(ben);
    expect(await finishUpload({ path: own, title: "x", spaceId: bensSpace })).toEqual(REFUSED);
    expect(await rowsOf(ana)).toEqual([]);
  });
});

describe("files from Google Drive", () => {
  const doc = { id: "1Doc_-x", name: "Essay", type: "application/vnd.google-apps.document" };
  const pdf = { id: "2Pdf", name: "Module.pdf", type: "application/pdf" };
  const open = (itemId: string) =>
    GET(new Request("http://localhost/files/x"), { params: Promise.resolve({ itemId }) });

  test("keeps a link, puts nothing in Storage, and opens in Drive", async () => {
    expect(await addDriveFiles({ spaceId, files: [doc, pdf] })).toEqual({});
    const rows = await rowsOf(ana);
    expect(rows).toMatchObject([
      { kind: "file", title: "Essay", driveId: "1Doc_-x", filePath: null, spaceId, content: { driveType: doc.type } },
      { kind: "file", title: "Module.pdf", driveId: "2Pdf", filePath: null, spaceId },
    ]);
    expect(await storedPaths()).toEqual([]);
    const response = await open(rows[0].id);
    expect(response.headers.get("location")).toBe("https://drive.google.com/open?id=1Doc_-x");
    expect(storage.createSignedUrl).not.toHaveBeenCalled();
  });

  test("picking a file again only takes its new name", async () => {
    await addDriveFiles({ spaceId, files: [pdf] });
    await addDriveFiles({ spaceId, files: [{ ...pdf, name: "Module 1.pdf" }, pdf, { ...pdf, name: "Last.pdf" }] });
    expect((await rowsOf(ana)).map(({ title }) => title)).toEqual(["Last.pdf"]);
  });

  test("two people can link the same file, and neither opens the other's row", async () => {
    await db.insert(items).values({ ownerId: ben.id, spaceId: await addSpace(ben), kind: "file", title: "x", driveId: pdf.id });
    expect(await addDriveFiles({ spaceId, files: [pdf] })).toEqual({});
    const [bens] = await rowsOf(ben);
    expect((await open(bens.id)).headers.get("location") ?? "").not.toContain("drive.google.com");
  });

  test.each([
    ["a type Andam does not take", { ...pdf, type: "application/zip" }],
    ["an ID that is not Google's", { ...pdf, id: "../x" }],
    ["no name", { ...pdf, name: " " }],
  ])("refuses %s", async (_case, file) => {
    expect(await addDriveFiles({ spaceId, files: [file] })).toEqual(REFUSED);
    expect(await rowsOf(ana)).toEqual([]);
  });

  test("refuses another user's subject", async () => {
    expect(await addDriveFiles({ spaceId: await addSpace(ben), files: [pdf] })).toEqual(REFUSED);
    expect(await rowsOf(ben)).toEqual([]);
  });

  test("deleting removes only the link", async () => {
    const upload = await addFile(ana);
    await addDriveFiles({ spaceId, files: [pdf] });
    const link = (await rowsOf(ana)).find(({ driveId }) => driveId)!;
    expect(await deleteFile({ id: link.id })).toEqual({});
    expect(storage.remove).not.toHaveBeenCalled();
    expect(await rowsOf(ana)).toMatchObject([{ id: upload.id }]);
  });
});

describe("the storage limit", () => {
  const MB = 1024 * 1024;
  const NO_ROOM = { error: expect.stringContaining("bigger than the storage you have left") };
  const start = (size: number) => startUpload({ extension: "pdf", size });
  const OPEN = { url: expect.any(String), path: expect.any(String) };

  test("a file that just fits may start, and one byte more may not", async () => {
    await arrive(newPath(ana), "2 minutes", 10 * MB);
    expect(await start(20 * MB)).toEqual(OPEN);
    expect(await start(20 * MB + 1)).toEqual(NO_ROOM);
  });

  test("at the limit nothing starts, until a file is deleted", async () => {
    const { id, path } = await addFile(ana);
    await db.execute(
      sql`update storage.objects set metadata = ${`{"size":${30 * MB}}`}::jsonb where name = ${path}`,
    );
    expect(await start(1)).toEqual({ error: expect.stringContaining("Your storage is full") });
    expect(await deleteFile({ id })).toEqual({});
    expect(await start(1)).toEqual(OPEN);
  });

  test("a file bigger than it said gets no row", async () => {
    const path = await arrive(newPath(ana), "0 minutes", 30 * MB + 1);
    expect(await finishUpload({ path, title: "x", spaceId })).toMatchObject(NO_ROOM);
    expect(await rowsOf(ana)).toEqual([]);
  });

  test("follows the person's own limit, and only their files count", async () => {
    await arrive(newPath(ben), "2 minutes", 25 * MB);
    await db.insert(uploadLimits).values({ ownerId: ana.id, maxBytes: 5 * MB });
    expect(await start(5 * MB)).toEqual(OPEN);
    expect(await start(5 * MB + 1)).toEqual(NO_ROOM);
  });
});

describe("giving up on an upload", () => {
  test("deletes the file that has no row", async () => {
    const path = await arrive(newPath(ana));
    expect(await dropUpload({ path })).toEqual({ saved: false });
    expect(await storedPaths()).toEqual([]);
  });

  test("keeps the file when the row was saved after all", async () => {
    const { path } = await addFile(ana);
    expect(await dropUpload({ path })).toEqual({ saved: true });
    expect(await storedPaths()).toEqual([path]);
    expect(revalidatePath).toHaveBeenCalledOnce();
  });

  test("never deletes another user's file", async () => {
    const path = await arrive(newPath(ben));
    await dropUpload({ path });
    expect(await storedPaths()).toEqual([path]);
  });
});

test("the next upload deletes the user's own leftovers, and nothing else", async () => {
  await arrive(newPath(ana), "2 hours");
  const kept = [
    (await addFile(ana)).path,
    await arrive(newPath(ana), "10 minutes"),
    await arrive(newPath(ben), "2 hours"),
  ];
  await startUpload({ extension: "pdf", size: 1 });
  expect(await storedPaths()).toEqual(kept.sort());
});

test("an upload still starts when the leftovers cannot be deleted", async () => {
  await arrive(newPath(ana), "2 hours");
  storage.remove.mockResolvedValue({ data: null, error: {} });
  expect(await startUpload({ extension: "pdf", size: 1 })).toMatchObject({
    url: expect.any(String),
  });
  expect(log).toHaveBeenCalled();
});

describe("deleting a file", () => {
  test("deletes the row and the file", async () => {
    const { id } = await addFile(ana);
    expect(await deleteFile({ id })).toEqual({});
    expect(await rowsOf(ana)).toEqual([]);
    expect(await storedPaths()).toEqual([]);
  });

  test.each([
    ["says no", { data: null, error: {} }],
    ["says yes but keeps it", NO_ERROR],
  ])("keeps the row when Storage %s", async (_case, answer) => {
    const { id, path } = await addFile(ana);
    storage.remove.mockResolvedValue(answer);
    expect(await deleteFile({ id })).toEqual(REFUSED);
    expect(await rowsOf(ana)).toHaveLength(1);
    expect(await storedPaths()).toEqual([path]);
  });

  test("does not touch another user's file or saved work", async () => {
    const { id } = await addFile(ben);
    const [work] = await db
      .insert(items)
      .values({ ownerId: ana.id, kind: "work", title: "Mine" })
      .returning();
    expect(await deleteFile({ id })).toEqual(REFUSED);
    expect(await deleteFile({ id: work.id })).toEqual(REFUSED);
    expect(storage.remove).not.toHaveBeenCalled();
    expect(await rowsOf(ana)).toHaveLength(1);
  });
});

describe("opening a file", () => {
  const open = (itemId: string) =>
    GET(new Request("http://localhost/files/x"), { params: Promise.resolve({ itemId }) });

  test("leads to a link that ends soon and is not kept", async () => {
    const { id, path } = await addFile(ana);
    const response = await open(id);
    expect(response.headers.get("location")).toContain(path);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("location")).not.toContain("download");
    expect(storage.createSignedUrl.mock.calls[0][1]).toBeLessThanOrEqual(300);
  });

  test("downloads a Word file under its own name", async () => {
    const { id } = await addFile(ana, "Ulat ni Niña & Co #1.docx", "docx");
    const link = new URL((await open(id)).headers.get("location")!);
    expect(link.searchParams.get("download")).toBe("Ulat ni Niña & Co #1.docx");
    expect(link.searchParams.get("token")).toBe("y");
  });

  test("another user's file and a wrong ID are not found", async () => {
    const { id } = await addFile(ben);
    for (const wrong of [id, crypto.randomUUID(), "x"]) {
      expect((await open(wrong)).status).toBe(404);
    }
    expect(storage.createSignedUrl).not.toHaveBeenCalled();
  });

  test("says so when Storage makes no link", async () => {
    storage.createSignedUrl.mockResolvedValue({ data: null, error: {} });
    expect((await open((await addFile(ana)).id)).status).toBe(502);
  });
});
