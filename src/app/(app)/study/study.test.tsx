import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { asUser, type Db } from "@/db/as-user";
import { items, profiles, spaces, templates } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { NOTE_KIND } from "@/lib/work-limits";
import NotesPage from "../notes/page";
import { groupStudy, listStudy } from "./list-study";
import { FEW, FewCards, StudyGroups } from "./study-groups";

vi.mock("@/db");
vi.mock("@/lib/session");

describe("what Study lists", () => {
  type User = { id: string; email: string };
  let db: Db;
  let close: () => Promise<void>;
  let ana: User;
  let ben: User;

  beforeAll(async () => {
    ({ db, close } = await createTestDb());
  });
  afterAll(() => close());
  beforeEach(async () => {
    ana = await addUser(db, "ana@example.com");
    ben = await addUser(db, "ben@example.com");
    await db.insert(profiles).values([{ ownerId: ana.id }, { ownerId: ben.id }]);
  });

  const addSubject = async (user: User, name: string, archived = false) =>
    (
      await db
        .insert(spaces)
        .values({ ownerId: user.id, name, archivedAt: archived ? new Date() : null })
        .returning()
    )[0].id;
  let minute = 0;
  const work = (user: User, spaceId: string | null, templateKind: string, title: string) => ({
    ownerId: user.id,
    spaceId,
    kind: "work" as const,
    title,
    content: { text: `Text of ${title}`, templateKind },
    updatedAt: new Date(Date.UTC(2026, 0, 1, 0, minute++)),
  });
  const groupsOf = async (user: User) =>
    groupStudy(await asUser(db, user.id, (tx) => listStudy(tx))).map((group) => ({
      name: group.name,
      archived: group.archived,
      toRead: group.toRead.map(({ title }) => title),
      toPractice: group.toPractice.map(({ title }) => title),
    }));

  test("each note, file, quiz and set of cards once, under its subject, the newest first", async () => {
    const zoology = await addSubject(ana, "Zoology");
    const algebra = await addSubject(ana, "Algebra");
    const old = await addSubject(ana, "Biology", true);
    await addSubject(ana, "Empty subject");
    await db.insert(items).values([
      work(ana, null, NOTE_KIND, "Loose note"),
      work(ana, zoology, "simple-notes", "Zoo notes"),
      work(ana, zoology, "quiz", "Zoo quiz"),
      work(ana, zoology, NOTE_KIND, "Zoo note"),
      work(ana, algebra, "flashcards", "Algebra cards"),
      work(ana, algebra, "quiz", "Algebra quiz"),
      work(ana, old, "reviewer", "Old reviewer"),
      // Not to study from: only in Saved work.
      work(ana, algebra, "lab-worksheet", "Lab"),
      { ownerId: ana.id, kind: "work", title: "No kind", content: { text: "x" } },
      work(ben, null, NOTE_KIND, "Ben's note"),
      {
        ownerId: ana.id,
        spaceId: algebra,
        kind: "file",
        title: "Module.pdf",
        filePath: `${ana.id}/module.pdf`,
      },
    ]);

    expect(await groupsOf(ana)).toEqual([
      {
        name: "Algebra",
        archived: false,
        toRead: ["Module.pdf"],
        toPractice: ["Algebra quiz", "Algebra cards"],
      },
      { name: "Zoology", archived: false, toRead: ["Zoo note", "Zoo notes"], toPractice: ["Zoo quiz"] },
      { name: "Biology", archived: true, toRead: ["Old reviewer"], toPractice: [] },
      { name: null, archived: false, toRead: ["Loose note"], toPractice: [] },
    ]);
  });

  test("two subjects with the same name stay apart", async () => {
    const first = await addSubject(ana, "Biology");
    const second = await addSubject(ana, "Biology");
    await db.insert(items).values([
      work(ana, first, NOTE_KIND, "One"),
      work(ana, second, NOTE_KIND, "Two"),
      work(ana, first, NOTE_KIND, "Three"),
    ]);
    const groups = await groupsOf(ana);
    expect(groups.map(({ toRead }) => toRead).sort()).toEqual([["Three", "One"], ["Two"]]);
  });

  test("the text comes only with what is counted, and the format's name with what has one", async () => {
    await db.insert(templates).values({
      ownerId: ana.id,
      kind: "simple-notes",
      name: "Short notes",
      sections: [],
      rules: [],
    });
    await db.insert(items).values([
      work(ana, null, NOTE_KIND, "Note"),
      work(ana, null, "simple-notes", "Notes"),
      work(ana, null, "quiz", "Quiz"),
    ]);
    const rows = await asUser(db, ana.id, (tx) => listStudy(tx));
    expect(rows.map(({ title, text, format }) => [title, text, format])).toEqual([
      ["Quiz", "Text of Quiz", null],
      ["Notes", null, "Short notes"],
      ["Note", null, null],
    ]);
  });
});

describe("the subjects", () => {
  const subject = (id: string, name: string | null, title: string) => ({
    id,
    name,
    heading: <h2>{name}</h2>,
    parts: [
      { title: "study.toRead" as const, cards: [{ id: title, title, card: <p>{title}</p> }] },
      { title: "study.toPractice" as const, cards: [] },
    ],
  });
  const biology = subject("1", "Biology", "Cell notes");
  const none = subject("none", null, "Loose note");

  test("all show at first, with a chip for each and All picked", () => {
    const html = renderToStaticMarkup(<StudyGroups columns="grid-cols-4" groups={[biology, none]} />);
    expect(html.match(/<button/g)).toHaveLength(3);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-pressed="true"[^>]*>(<[^>]*>)*All</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>(<[^>]*>)*No subject</);
    expect(html).toContain("Cell notes");
    expect(html).toContain("Loose note");
    // A part with nothing in it is left out.
    expect(html).not.toContain("To practice");
  });

  test("one alone has nothing to pick, so no chips", () => {
    const html = renderToStaticMarkup(<StudyGroups columns="grid-cols-4" groups={[biology]} />);
    expect(html).not.toContain("<button");
    expect(html).toContain("Cell notes");
  });
});

describe("a few of each", () => {
  const draw = (count: number, searching = false) =>
    renderToStaticMarkup(
      <FewCards
        title="study.toRead"
        subject="Biology"
        className="grid-cols-2"
        searching={searching}
        cards={Array.from({ length: count }, (_, i) => ({ id: `${i}`, card: <a href="#">Card</a> }))}
      />,
    );

  test("a button says how many there are when some are left out", () => {
    const html = draw(FEW + 3);
    expect(html.match(/<li/g)).toHaveLength(FEW);
    expect(html).toContain(`aria-label="See all ${FEW + 3}: To read, Biology"`);
  });

  test("a search shows all it found", () => {
    const html = draw(FEW + 3, true);
    expect(html.match(/<li/g)).toHaveLength(FEW + 3);
    expect(html).not.toContain("<button");
  });

  test("no button when all of them show", () => {
    const html = draw(FEW);
    expect(html.match(/<li/g)).toHaveLength(FEW);
    expect(html).not.toContain("<button");
  });
});

test("the old Notes page leads to Study", () => {
  expect(() => NotesPage()).toThrow(
    expect.objectContaining({ digest: expect.stringContaining(";/study;") }),
  );
});
