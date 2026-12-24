import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { queryAsUser } from "@/db";
import { asUser, type Db } from "@/db/as-user";
import { items, profiles, spaces, tasks, templates } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { THEMES } from "@/lib/choices";
import { requireUser } from "@/lib/session";
import { SUBJECT_COLORS } from "@/lib/subject-colors";
import * as studyActions from "@/modules/study/actions";
import * as aiActions from "./(home)/fill/[templateId]/actions";
import * as courseActions from "./course/actions";
import * as fileActions from "./files/actions";
import * as formatActions from "./formats/actions";
import * as sampleActions from "./formats/sample/actions";
import * as shareActions from "./formats/share/actions";
import * as itemActions from "./items/actions";
import { listWork } from "./items/work-cards";
import * as settingsActions from "./settings/actions";
import * as deleteActions from "./settings/delete/actions";
import * as shelfActions from "./shelf/actions";
import * as spaceActions from "./spaces/actions";
import * as studyLoadActions from "./spaces/study-load/actions";
import * as setActions from "./study/sets/actions";
import * as taskActions from "./tasks/actions";

const { saveDetails, saveLanguage, saveLook, saveTouches } = settingsActions;
const { addSpace, archiveSpace, renameSpace, saveSpaceDetails, setSpaceColor } = spaceActions;
const { deleteWork, editWork, readNotes, saveNote, saveWork, setWorkPhotos } = itemActions;
const { addTask, deleteTask, editTask, setTaskStatus } = taskActions;

// The real actions on a real (in-memory) database, with only the session faked.
vi.mock("@/db");
vi.mock("@/lib/session");
vi.mock("next/cache");

let db: Db;
let close: () => Promise<void>;
let ana: { id: string; email: string };
let ben: { id: string; email: string };

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

beforeEach(async () => {
  vi.clearAllMocks();
  ana = await addUser(db, "ana@example.com");
  ben = await addUser(db, "ben@example.com");
  await db.insert(profiles).values([{ ownerId: ana.id }, { ownerId: ben.id }]);
  signInAs(ana);
});

function signInAs(user: { id: string; email: string }) {
  vi.mocked(requireUser).mockResolvedValue(user);
  vi.mocked(queryAsUser).mockImplementation((query) =>
    asUser(db, user.id, query),
  );
}

// Next.js stops a page or an action by throwing.
const REDIRECT = Object.assign(new Error("NEXT_REDIRECT"), {
  digest: "NEXT_REDIRECT;replace;/sign-in;307;",
});

const GONE = { error: expect.stringContaining("no longer here") };
const REFUSED = { error: expect.any(String) };

// Every "use server" file that needs a signed-in user, by its path under src/.
const ACTIONS = {
  "app/(app)/(home)/fill/[templateId]/actions.ts": aiActions,
  "app/(app)/course/actions.ts": courseActions,
  "app/(app)/files/actions.ts": fileActions,
  "app/(app)/formats/actions.ts": formatActions,
  "app/(app)/formats/sample/actions.ts": sampleActions,
  "app/(app)/formats/share/actions.ts": shareActions,
  "app/(app)/items/actions.ts": itemActions,
  "app/(app)/settings/actions.ts": settingsActions,
  "app/(app)/settings/delete/actions.ts": deleteActions,
  "app/(app)/shelf/actions.ts": shelfActions,
  "app/(app)/spaces/actions.ts": spaceActions,
  "app/(app)/spaces/study-load/actions.ts": studyLoadActions,
  "app/(app)/study/sets/actions.ts": setActions,
  "app/(app)/tasks/actions.ts": taskActions,
  "modules/study/actions.ts": studyActions,
};

test("the list above has every file of server actions", () => {
  const src = fileURLToPath(new URL("../../", import.meta.url));
  const found = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((path) => /\.tsx?$/.test(path) && !path.includes(".test."))
    .filter((path) => /^["']use server["']/m.test(readFileSync(src + path, "utf8")))
    .map((path) => path.replaceAll("\\", "/"));
  // Signing in and out is for someone who is not signed in too.
  expect(found.sort()).toEqual([...Object.keys(ACTIONS), "app/auth/actions.ts"].sort());
});

test("every action stops when nobody is signed in, before it reads the input", async () => {
  vi.mocked(requireUser).mockRejectedValue(REDIRECT);
  for (const actions of Object.values(ACTIONS)) {
    for (const action of Object.values(actions)) {
      await expect(action({} as never)).rejects.toBe(REDIRECT);
    }
  }
  expect(queryAsUser).not.toHaveBeenCalled();
});

test("a session that ends halfway still leads to the sign-in page", async () => {
  vi.mocked(queryAsUser).mockRejectedValue(REDIRECT);
  await expect(saveLook({ theme: "pink", mode: "dark" })).rejects.toBe(REDIRECT);
});

test("a database error is reported without its private details", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(queryAsUser).mockRejectedValue(
    Object.assign(new Error("secret"), { code: "08006" }),
  );
  expect(await saveLook({ theme: "pink", mode: "dark" })).toEqual({
    error: "Not saved. Please try again.",
  });
  expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  expect(revalidatePath).not.toHaveBeenCalled();
  log.mockRestore();
});

describe("language", () => {
  const languageOf = async (user: { id: string }) => {
    const [row] = await db
      .select({ language: profiles.language, languageMix: profiles.languageMix })
      .from(profiles)
      .where(eq(profiles.ownerId, user.id));
    return row;
  };
  const english = { language: "en", languageMix: null };

  test("starts as English with no mix", async () => {
    expect(await languageOf(ana)).toEqual(english);
  });

  test("is saved to the user's own profile only", async () => {
    expect(await saveLanguage({ language: "tl", languageMix: "en" })).toEqual({});
    expect(await languageOf(ana)).toEqual({ language: "tl", languageMix: "en" });
    expect(await languageOf(ben)).toEqual(english);
    expect(await saveLanguage({ language: "ceb", languageMix: null })).toEqual({});
    expect(await languageOf(ana)).toEqual({ language: "ceb", languageMix: null });
  });

  test("must be one of the known ones", async () => {
    expect(await saveLanguage({ language: "fr", languageMix: null } as never)).toEqual(REFUSED);
    expect(await saveLanguage({ language: "en", languageMix: "fr" } as never)).toEqual(REFUSED);
    expect(await languageOf(ana)).toEqual(english);
  });

  test("cannot mix a language with itself", async () => {
    expect(await saveLanguage({ language: "tl", languageMix: "tl" })).toEqual({
      error: "Pick a second language that is not the same as the first.",
    });
    expect(await languageOf(ana)).toEqual(english);
  });

  test("the database refuses a mix of a language with itself too", async () => {
    await expect(
      db
        .update(profiles)
        .set({ language: "ceb", languageMix: "ceb" })
        .where(eq(profiles.ownerId, ana.id)),
    ).rejects.toThrow();
  });
});

describe("Bisaya touches", () => {
  const touchesOf = async (user: { id: string }) => {
    const [row] = await db
      .select({ bisayaTouches: profiles.bisayaTouches })
      .from(profiles)
      .where(eq(profiles.ownerId, user.id));
    return row.bisayaTouches;
  };

  test("start on, as the app looked before the switch", async () => {
    expect(await touchesOf(ana)).toBe(true);
  });

  test("are saved to the user's own profile only", async () => {
    expect(await saveTouches({ bisayaTouches: false })).toEqual({});
    expect(await touchesOf(ana)).toBe(false);
    expect(await touchesOf(ben)).toBe(true);
    expect(await saveTouches({ bisayaTouches: true })).toEqual({});
    expect(await touchesOf(ana)).toBe(true);
  });

  test("must be on or off", async () => {
    expect(await saveTouches({ bisayaTouches: "off" } as never)).toEqual(REFUSED);
    expect(await saveTouches({} as never)).toEqual(REFUSED);
    expect(await touchesOf(ana)).toBe(true);
  });

  test("leave the language as it is", async () => {
    await saveLanguage({ language: "tl", languageMix: "en" });
    await saveTouches({ bisayaTouches: false });
    const [row] = await db
      .select({ language: profiles.language, languageMix: profiles.languageMix })
      .from(profiles)
      .where(eq(profiles.ownerId, ana.id));
    expect(row).toEqual({ language: "tl", languageMix: "en" });
  });
});

describe("theme", () => {
  const lookOf = async (user: { id: string }) => {
    const [row] = await db
      .select({ theme: profiles.theme, mode: profiles.mode })
      .from(profiles)
      .where(eq(profiles.ownerId, user.id));
    return row;
  };

  test("is saved to the user's own profile only", async () => {
    expect(await saveLook({ theme: "pink", mode: "dark" })).toEqual({});
    expect(await lookOf(ana)).toEqual({ theme: "pink", mode: "dark" });
    expect(await lookOf(ben)).toEqual({ theme: "black-and-white", mode: "system" });
  });

  // A theme added to the list without its migration fails here.
  test.each(THEMES)("the database accepts %s", async (theme) => {
    expect(await saveLook({ theme, mode: "light" })).toEqual({});
    expect((await lookOf(ana)).theme).toBe(theme);
  });

  test("must be one of the known ones", async () => {
    expect(await saveLook({ theme: "red", mode: "dark" } as never)).toEqual(REFUSED);
    expect((await lookOf(ana)).theme).toBe("black-and-white");
  });
});

describe("saved details", () => {
  const profileDetails = async (user: { id: string }) => {
    const [row] = await db
      .select({ details: profiles.details })
      .from(profiles)
      .where(eq(profiles.ownerId, user.id));
    return row.details;
  };
  const spaceFor = async (user: { id: string }) => {
    const [row] = await db
      .insert(spaces)
      .values({ ownerId: user.id, name: "Biology" })
      .returning();
    return row.id;
  };
  const spaceDetails = async (id: string) => {
    const [row] = await db.select({ details: spaces.details }).from(spaces).where(eq(spaces.id, id));
    return row.details;
  };

  test("are saved to the user's own profile, and only the ones sent change", async () => {
    expect(await saveDetails({ details: { Program: " Sample Program ", Sem: "1st" } })).toEqual({});
    expect(await saveDetails({ details: { Sem: "2nd", "Year & Section": "Sample Section" } })).toEqual({});
    expect(await profileDetails(ana)).toEqual({
      Program: "Sample Program",
      Sem: "2nd",
      "Year & Section": "Sample Section",
    });
    expect(await profileDetails(ben)).toEqual({});
  });

  test("an empty value takes the detail out", async () => {
    await saveDetails({ details: { Program: "Sample Program", Sem: "1st" } });
    expect(await saveDetails({ details: { Program: " \n " } })).toEqual({});
    expect(await profileDetails(ana)).toEqual({ Sem: "1st" });
  });

  test("keep their lines, quotes and signs as typed", async () => {
    const value = 'Sample "One"\nSample O\'Two \\\\ 100%';
    await saveDetails({ details: { Members: value } });
    expect(await profileDetails(ana)).toEqual({ Members: value });
  });

  test("a Space has its own, and only its owner can change them", async () => {
    const id = await spaceFor(ana);
    expect(await saveSpaceDetails({ id, details: { Course: "Sample Course" } })).toEqual({});
    expect(await spaceDetails(id)).toEqual({ Course: "Sample Course" });
    expect(await profileDetails(ana)).toEqual({});

    const bens = await spaceFor(ben);
    expect(await saveSpaceDetails({ id: bens, details: { Course: "Mine" } })).toEqual(GONE);
    expect(await spaceDetails(bens)).toEqual({});
  });

  test.each([
    ["a value over the limit", { Program: "x".repeat(2001) }],
    ["an empty label", { " ": "x" }],
    ["a label over the limit", { ["x".repeat(81)]: "x" }],
    ["too many details", Object.fromEntries(Array.from({ length: 61 }, (_, i) => [`L${i}`, "x"]))],
    ["a value that is not text", { Program: 1 }],
  ])("%s is refused", async (_case, details) => {
    const id = await spaceFor(ana);
    expect(await saveDetails({ details } as never)).toEqual(REFUSED);
    expect(await saveSpaceDetails({ id, details } as never)).toEqual(REFUSED);
    expect(await profileDetails(ana)).toEqual({});
    expect(await spaceDetails(id)).toEqual({});
  });
});

describe("Spaces", () => {
  const spacesOf = (user: { id: string }) =>
    db.select().from(spaces).where(eq(spaces.ownerId, user.id));
  const addFor = async (user: { id: string }, name: string) => {
    const [row] = await db
      .insert(spaces)
      .values({ ownerId: user.id, name })
      .returning();
    return row;
  };

  test("a user can add, rename, archive and restore one", async () => {
    expect(await addSpace({ name: "  Biology " })).toEqual({});
    const [{ id }] = await spacesOf(ana);
    expect(await renameSpace({ id, name: "Botany" })).toEqual({});
    expect(await archiveSpace({ id, archived: true })).toEqual({});
    expect(await spacesOf(ana)).toMatchObject([
      { name: "Botany", archivedAt: expect.any(Date) },
    ]);
    expect(await archiveSpace({ id, archived: false })).toEqual({});
    expect(await spacesOf(ana)).toMatchObject([{ name: "Botany", archivedAt: null }]);
    expect(revalidatePath).toHaveBeenCalledTimes(4);
    // Every page kept in the browser shows the change, not only this one.
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  test.each(["", "   ", "x".repeat(81)])("the name %j is refused", async (name) => {
    const { id } = await addFor(ana, "Biology");
    expect(await addSpace({ name })).toEqual(REFUSED);
    expect(await renameSpace({ id, name })).toEqual(REFUSED);
    expect(await spacesOf(ana)).toMatchObject([{ name: "Biology" }]);
  });

  test("another user's Space cannot be renamed or archived", async () => {
    const { id } = await addFor(ben, "Ben's");
    expect(await renameSpace({ id, name: "Mine" })).toEqual(GONE);
    expect(await archiveSpace({ id, archived: true })).toEqual(GONE);
    expect(await spacesOf(ben)).toMatchObject([{ name: "Ben's", archivedAt: null }]);
  });

  test("an owner sent from the browser is ignored", async () => {
    await addSpace({ name: "Biology", ownerId: ben.id } as never);
    expect(await spacesOf(ana)).toHaveLength(1);
    expect(await spacesOf(ben)).toHaveLength(0);
  });

  test("an ID that is not an ID is refused", async () => {
    expect(await renameSpace({ id: "1 or 1=1", name: "x" })).toEqual(REFUSED);
  });

  test("a new Space gets the color the fewest Spaces use", async () => {
    await addSpace({ name: "Biology" });
    await addSpace({ name: "Physics" });
    const rows = await spacesOf(ana);
    expect(rows.map(({ color }) => color).sort()).toEqual(["orange", "red"]);
  });

  test("a user can pick a color for their own Space, or none", async () => {
    const { id } = await addFor(ana, "Biology");
    expect(await setSpaceColor({ id, color: "teal" })).toEqual({});
    expect(await spacesOf(ana)).toMatchObject([{ color: "teal" }]);
    expect(await setSpaceColor({ id, color: null })).toEqual({});
    expect(await spacesOf(ana)).toMatchObject([{ color: null }]);
    expect(await setSpaceColor({ id, color: "#ff0000" })).toEqual(REFUSED);
  });

  test.each(SUBJECT_COLORS)("the database accepts the color %s", async (color) => {
    const { id } = await addFor(ana, "Biology");
    expect(await setSpaceColor({ id, color })).toEqual({});
  });

  test("another user's Space color cannot be changed", async () => {
    const { id } = await addFor(ben, "Ben's");
    expect(await setSpaceColor({ id, color: "red" })).toEqual(GONE);
    expect(await spacesOf(ben)).toMatchObject([{ color: null }]);
  });

  test("the database refuses a color outside the list", async () => {
    await expect(
      db.insert(spaces).values({ ownerId: ana.id, name: "x", color: "gold" as never }),
    ).rejects.toThrow();
  });
});

describe("tasks", () => {
  const tasksOf = (user: { id: string }) =>
    db.select().from(tasks).where(eq(tasks.ownerId, user.id));
  const spaceFor = async (user: { id: string }) => {
    const [row] = await db
      .insert(spaces)
      .values({ ownerId: user.id, name: "Biology" })
      .returning();
    return row.id;
  };
  const plain = { title: "Read", dueDate: null, spaceId: null };

  test("a user can add, edit, change the status of and delete one", async () => {
    const spaceId = await spaceFor(ana);
    expect(await addTask({ title: " Read ", dueDate: "2026-12-31", spaceId })).toEqual({});
    const [{ id }] = await tasksOf(ana);
    expect(await tasksOf(ana)).toMatchObject([
      { title: "Read", dueDate: "2026-12-31", spaceId, status: "todo" },
    ]);
    expect(await setTaskStatus({ id, status: "doing" })).toEqual({});
    expect(await editTask({ ...plain, id, title: "Write" })).toEqual({});
    expect(await tasksOf(ana)).toMatchObject([
      { title: "Write", dueDate: null, spaceId: null, status: "doing" },
    ]);
    expect(await editTask({ ...plain, id, status: "done" })).toEqual({});
    expect(await tasksOf(ana)).toMatchObject([{ title: "Read", status: "done" }]);
    expect(await deleteTask({ id })).toEqual({});
    expect(await tasksOf(ana)).toEqual([]);
  });

  test.each([
    ["an empty title", { title: " " }],
    ["a long title", { title: "x".repeat(201) }],
    ["a date that does not exist", { dueDate: "2026-02-30" }],
    ["a Space that is not an ID", { spaceId: "x" }],
  ])("%s is refused", async (_case, wrong) => {
    expect(await addTask({ ...plain, ...wrong })).toEqual(REFUSED);
    expect(await tasksOf(ana)).toEqual([]);
  });

  test("another user's task cannot be edited, changed or deleted", async () => {
    const [{ id }] = await db
      .insert(tasks)
      .values({ ownerId: ben.id, title: "Ben's" })
      .returning();
    expect(await editTask({ ...plain, id })).toEqual(GONE);
    expect(await setTaskStatus({ id, status: "done" })).toEqual(GONE);
    expect(await deleteTask({ id })).toEqual(GONE);
    expect(await tasksOf(ben)).toMatchObject([{ title: "Ben's", status: "todo" }]);
  });

  test("a task cannot go into another user's Space", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const spaceId = await spaceFor(ben);
    expect(await addTask({ ...plain, spaceId })).toEqual(REFUSED);
    await addTask(plain);
    const [{ id }] = await tasksOf(ana);
    expect(await editTask({ ...plain, id, spaceId })).toEqual(REFUSED);
    expect(await tasksOf(ana)).toMatchObject([{ spaceId: null }]);
    log.mockRestore();
  });
});

// The file actions have their own tests, in ./files/files.test.ts.
describe("saved work", () => {
  const workOf = (user: { id: string }) =>
    db.select().from(items).where(eq(items.ownerId, user.id));
  const answer = {
    title: "Activity 4",
    text: "# Result\n\n[BLANK: mass]",
    templateKind: "lab-worksheet",
    spaceId: null,
    savedOn: "2026-12-18",
  };
  const spaceFor = async (user: { id: string }) => {
    const [row] = await db
      .insert(spaces)
      .values({ ownerId: user.id, name: "Biology" })
      .returning();
    return row.id;
  };

  test("saved work keeps the parts of its format, so later changes leave it as it was", async () => {
    const { addOwnFormat, changeOwnFormat } = formatActions;
    const parts = [
      { title: "Summary", instructions: "Retell it." },
      { title: "Cover photo", instructions: "A photo.", blank: "file" as const },
    ];
    const { id: templateId } = await addOwnFormat({ name: "Book report", sections: parts, rules: [] });
    const { id } = await saveWork({ ...answer, templateKind: "own", templateId });
    const contentOf = async () =>
      (await workOf(ana)).find((row) => row.id === id)!.content as Record<string, unknown>;
    expect((await contentOf()).parts).toEqual(parts);

    await changeOwnFormat({
      id: templateId!,
      name: "Book report",
      sections: [{ title: "Review", instructions: "What I liked." }],
      rules: [],
    });
    expect((await contentOf()).parts).toEqual(parts);

    // A format of another kind, or one that is not hers, gives no parts.
    const { id: other } = await saveWork({ ...answer, templateId });
    expect((await workOf(ana)).find((row) => row.id === other)!.content).not.toHaveProperty("parts");
    signInAs(ben);
    const { id: bens } = await saveWork({ ...answer, templateKind: "own", templateId });
    expect((await workOf(ben)).find((row) => row.id === bens)!.content).not.toHaveProperty("parts");
  });

  test("its card names the format it was made with", async () => {
    const [{ id: templateId }] = await db
      .insert(templates)
      .values({ ownerId: ana.id, kind: "lab-worksheet", name: "My lab sheet", sections: [], rules: [] })
      .returning();
    const { id: ownId } = await formatActions.addOwnFormat({
      name: "Book report",
      sections: [{ title: "Summary", instructions: "Retell it." }],
      rules: [],
    });
    await saveWork({ ...answer, title: "Kept", templateId });
    await saveWork({ ...answer, title: "Own", templateKind: "own", templateId: ownId });
    await saveNote({ title: "Note", text: "Cells", spaceId: null });
    // Saved before the name was kept.
    await db.insert(items).values(
      ["lab-worksheet", "own"].map((templateKind) => ({
        ownerId: ana.id,
        kind: "work" as const,
        title: `Older ${templateKind}`,
        content: { text: "Cells", templateKind },
      })),
    );
    await db.update(templates).set({ name: "Renamed" }).where(eq(templates.id, templateId));

    const rows = await queryAsUser((tx) => listWork(tx));
    expect(Object.fromEntries(rows.map(({ title, format }) => [title, format]))).toEqual({
      Kept: "My lab sheet",
      Own: "Book report",
      Note: null,
      "Older lab-worksheet": "Renamed",
      "Older own": null,
    });
  });

  test("a user can save, edit and delete it", async () => {
    const { id } = await saveWork({ ...answer, title: " Activity 4 " });
    expect(await workOf(ana)).toMatchObject([
      {
        id,
        kind: "work",
        title: "Activity 4",
        spaceId: null,
        content: { text: answer.text, templateKind: "lab-worksheet", savedOn: "2026-12-18" },
      },
    ]);

    const spaceId = await spaceFor(ana);
    const edit = { id: id!, title: "Activity 5", text: "New 'text' \\ $1", spaceId };
    expect(await editWork(edit)).toEqual({});
    expect(await workOf(ana)).toMatchObject([
      {
        title: "Activity 5",
        spaceId,
        content: {
          text: "New 'text' \\ $1",
          templateKind: "lab-worksheet",
          savedOn: "2026-12-18",
        },
      },
    ]);

    await expect(deleteWork({ id: id! })).rejects.toThrow("NEXT_REDIRECT");
    expect(await workOf(ana)).toEqual([]);
    expect(revalidatePath).toHaveBeenCalledTimes(3);
  });

  test("deleting leads back to the list it was in", async () => {
    const note = { title: "Cells", text: "My own words.", spaceId: null };
    const written = await saveNote(note);
    await expect(deleteWork({ id: written.id! })).rejects.toMatchObject({
      digest: expect.stringContaining(";/study;"),
    });
    const saved = await saveWork(answer);
    await expect(deleteWork({ id: saved.id! })).rejects.toMatchObject({
      digest: expect.stringContaining(";/items;"),
    });
  });

  test("keeps the saved details of that day, the Space's before the profile's", async () => {
    await db
      .update(profiles)
      .set({ details: { Program: "Sample Program", Sem: "Sample Sem" } })
      .where(eq(profiles.ownerId, ana.id));
    const [space] = await db
      .insert(spaces)
      .values({ ownerId: ana.id, name: "Biology", details: { Sem: "Space Sem" } })
      .returning();
    await saveWork({ ...answer, spaceId: space.id });
    // A change in Settings later does not reach work saved before it.
    await saveDetails({ details: { Program: "Next Program" } });
    expect(await workOf(ana)).toMatchObject([
      { content: { details: { Program: "Sample Program", Sem: "Space Sem" } } },
    ]);
  });

  test("a note has no format, and is edited like other saved work", async () => {
    const spaceId = await spaceFor(ana);
    const note = { title: " Cells ", text: "- [ ] **read**\n", spaceId };
    const { id } = await saveNote(note);
    const content = { templateKind: "my-note", parts: [] };
    expect(await workOf(ana)).toMatchObject([
      { id, kind: "work", title: "Cells", spaceId, content: { ...content, text: note.text } },
    ]);
    // With no saved details in it, unlike work made with a format.
    expect(Object.keys((await workOf(ana))[0].content).sort()).toEqual(["parts", "templateKind", "text"]);

    expect(await editWork({ id: id!, title: "Cells", text: "- [x] read", spaceId: null })).toEqual({});
    expect(await workOf(ana)).toMatchObject([
      { spaceId: null, content: { ...content, text: "- [x] read" } },
    ]);
    expect(await saveNote({ ...note, text: " \n" })).toEqual(REFUSED);
    expect(await saveNote({ ...note, title: "" })).toEqual(REFUSED);
  });

  test("only the user's own notes can be read for a prompt", async () => {
    const note = { title: "Cells", text: "# Cells", spaceId: null };
    const { id: mine } = await saveNote(note);
    const { id: work } = await saveWork(answer);
    signInAs(ben);
    const { id: bens } = await saveNote({ ...note, text: "Ben's" });
    signInAs(ana);
    expect(await readNotes([mine!, work!, bens!])).toEqual([{ id: mine, text: "# Cells" }]);
    expect(await readNotes(["x"])).toBeNull();
    expect(await readNotes([])).toBeNull();
  });

  test("the text is saved exactly as it was pasted", async () => {
    const text = "  1. Niña\u0303 \t25 °C\n\n\n* x *  \n";
    await saveWork({ ...answer, text });
    expect(await workOf(ana)).toMatchObject([{ content: { text } }]);
  });

  test.each([
    ["no title", { title: " " }],
    ["a long title", { title: "x".repeat(201) }],
    ["no text", { text: " \n" }],
    ["text over the limit", { text: "x".repeat(200_001) }],
    ["a Space that is not an ID", { spaceId: "x" }],
    ["no day", { savedOn: "" }],
    ["a day that is not a day", { savedOn: "2026-13-40" }],
    ["a day that does not exist", { savedOn: "2026-02-31" }],
  ])("%s is refused", async (_case, wrong) => {
    expect(await saveWork({ ...answer, ...wrong })).toEqual(REFUSED);
    expect(await workOf(ana)).toEqual([]);
  });

  test("another user's work, and a file, cannot be edited or deleted", async () => {
    const [bens, file] = await db
      .insert(items)
      .values([
        { ownerId: ben.id, kind: "work", title: "Ben's" },
        { ownerId: ana.id, kind: "file", title: "a.pdf", filePath: `${ana.id}/a.pdf` },
      ])
      .returning();
    for (const { id } of [bens, file]) {
      expect(await editWork({ ...answer, id })).toEqual(GONE);
      expect(await deleteWork({ id })).toEqual(GONE);
    }
    expect(await workOf(ben)).toMatchObject([{ title: "Ben's" }]);
    expect(await workOf(ana)).toMatchObject([{ title: "a.pdf" }]);
  });

  test("it cannot go into another user's Space", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await saveWork({ ...answer, spaceId: await spaceFor(ben) })).toEqual(REFUSED);
    expect(await workOf(ana)).toEqual([]);
    log.mockRestore();
  });

  describe("photos", () => {
    const upload = async (user: { id: string }, name: string) => {
      const filePath = `${user.id}/${crypto.randomUUID()}.${name.split(".")[1]}`;
      const [row] = await db
        .insert(items)
        .values({ ownerId: user.id, kind: "file", title: name, filePath })
        .returning();
      return row.id;
    };
    const placed = (fileId: string, caption = "") => ({ part: "Documentation", fileId, caption });
    const contentOf = async (id: string) =>
      (await workOf(ana)).find((row) => row.id === id)?.content;

    test("a user can place, caption and take out photos, and the text stays", async () => {
      const { id } = await saveWork(answer);
      const [one, two] = [await upload(ana, "a.jpg"), await upload(ana, "b.png")];
      const photos = [placed(one, " Day 1 "), placed(two)];
      expect(await setWorkPhotos({ id: id!, photos })).toEqual({});
      expect(await contentOf(id!)).toEqual({
        text: answer.text,
        templateKind: "lab-worksheet",
        photos: [placed(one, "Day 1"), placed(two)],
        savedOn: "2026-12-18",
        details: {},
      });

      // Editing the text keeps the photos.
      await editWork({ ...answer, id: id!, text: "New" });
      expect(await contentOf(id!)).toMatchObject({
        text: "New",
        photos: [placed(one, "Day 1"), placed(two)],
      });

      expect(await setWorkPhotos({ id: id!, photos: [] })).toEqual({});
      expect(await contentOf(id!)).toMatchObject({ text: "New", photos: [] });
    });

    test("another user's files, and files deleted since, are left out", async () => {
      const { id } = await saveWork(answer);
      const own = await upload(ana, "a.jpg");
      const deleted = await upload(ana, "b.jpg");
      await db.delete(items).where(eq(items.id, deleted));
      const others = [
        await upload(ben, "c.jpg"),
        // Saved work is not a file.
        id!,
        crypto.randomUUID(),
      ];
      const photos = [placed(own), placed(deleted), ...others.map((fileId) => placed(fileId))];
      expect(await setWorkPhotos({ id: id!, photos })).toEqual({});
      expect((await contentOf(id!))?.photos).toEqual([placed(own)]);
    });

    test("a file that is not a photo, or another user's work, is refused", async () => {
      const { id } = await saveWork(answer);
      const own = await upload(ana, "a.jpg");
      // The Word and PDF files cannot show these.
      for (const name of ["notes.pdf", "photo.heic"]) {
        const photos = [placed(own), placed(await upload(ana, name))];
        expect(await setWorkPhotos({ id: id!, photos })).toEqual(GONE);
      }
      const [bens] = await db
        .insert(items)
        .values({ ownerId: ben.id, kind: "work", title: "Ben's" })
        .returning();
      expect(await setWorkPhotos({ id: bens.id, photos: [placed(own)] })).toEqual(GONE);
      expect((await contentOf(id!))?.photos).toBeUndefined();
      expect((await workOf(ben))[0].content).toEqual({});
    });

    test.each([
      ["a long caption", [{ part: "Documentation", caption: "x".repeat(301) }]],
      ["no part", [{ part: " ", caption: "" }]],
      [
        "too many photos",
        Array.from({ length: 41 }, () => ({ part: "Documentation", caption: "" })),
      ],
    ])("%s is refused", async (_case, list) => {
      const { id } = await saveWork(answer);
      const fileId = await upload(ana, "a.jpg");
      const photos = list.map((photo) => ({ ...photo, fileId }));
      expect(await setWorkPhotos({ id: id!, photos })).toEqual(REFUSED);
      expect((await contentOf(id!))?.photos).toBeUndefined();
    });
  });
});
