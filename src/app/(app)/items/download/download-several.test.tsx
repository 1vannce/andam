import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prerender } from "react-dom/static";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { queryAsUser } from "@/db";
import { asUser, type Db } from "@/db/as-user";
import { items, spaces } from "@/db/schema";
import { addUser, createTestDb } from "@/db/test-db";
import { NO_SAVED_PARTS } from "@/lib/saved-details";
import { DownloadSeveral, moved } from "./download-several";
import DownloadSeveralPage from "./page";

vi.mock("@/db", () => ({ queryAsUser: vi.fn() }));

const piece = (text: string) => ({ text, parts: [], photos: [], saved: NO_SAVED_PARTS });
const works = [
  { id: "a", title: "Part 1", subject: "Biology", piece: piece("One") },
  { id: "b", title: "Part 2", subject: null, piece: piece("Two") },
];
const draw = (startWith: string[], best = false, more: number | null = null) =>
  renderToStaticMarkup(
    <DownloadSeveral {...{ name: "Biology", best, works, startWith, more, formulas: {} }} />,
  );

test("offers no download until a work is picked", () => {
  const html = draw([]);
  expect(html).toContain("Pick at least one work to download.");
  expect(html).not.toContain('value="Biology"');
  expect(html.match(/<button/g)).toHaveLength(2);
});

test("opens with the works it was given, in that order", () => {
  const html = draw(["b", "a"]);
  expect(html).toContain("In your file: 2");
  expect(html.indexOf("Part 2")).toBeLessThan(html.indexOf("Part 1"));
  expect(html).toContain('value="Biology"');
  expect(html).not.toContain("Add another");
});

test("a portfolio says what it is, and that none is marked yet", () => {
  const html = draw([], true);
  expect(html).toContain("Your portfolio");
  expect(html).toContain("No work is marked as your best yet.");
});

test("says when only the newest works are shown", () => {
  expect(draw([], false, 40)).toContain("Only the 40 most recent works are shown.");
});

test("a move changes only the order", () => {
  expect(moved(["a", "b", "c"], 2, 1)).toEqual(["a", "c", "b"]);
  expect(moved(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
});

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

// The titles in the file, then the ones to pick from, on the real page and database.
async function open(ownerId: string, asked: Record<string, string>) {
  vi.mocked(queryAsUser).mockImplementation((query) => asUser(db, ownerId, query));
  const page = DownloadSeveralPage({
    params: Promise.resolve({}),
    searchParams: Promise.resolve(asked),
  }) as ReactElement;
  const { prelude } = await prerender(page);
  const html = await new Response(prelude).text();
  const [inFile = "", others = ""] = html.split("<ol")[1]?.split("</ol>") ?? [];
  const titles = (part: string) =>
    [...part.matchAll(/<span class="block font-semibold">([^<]*)</g)].map(([, title]) => title);
  return { inFile: titles(inFile), others: titles(others), html };
}

test("a subject's works or the best ones are picked, and the rest can be added", async () => {
  const ana = await addUser(db, "ana@example.com");
  const ben = await addUser(db, "ben@example.com");
  const [biology] = await db
    .insert(spaces)
    .values({ ownerId: ana.id, name: "Biology", details: { Teacher: "Subject Teacher" } })
    .returning();
  const header = {
    title: "Header",
    instructions: "Header.",
    blank: "saved",
    fields: ["Name of Instructor"],
  };
  const work = (title: string, minute: number, more: object = {}, details = {}) => ({
    ownerId: ana.id,
    kind: "work" as const,
    title,
    content: { text: title, parts: [header], savedOn: "2026-12-18", details },
    updatedAt: new Date(Date.UTC(2026, 11, 18, 8, minute)),
    ...more,
  });
  await db.insert(items).values([
    work("First", 1, { spaceId: biology.id }, { Teacher: "Teacher that day" }),
    work("Second", 2, { spaceId: biology.id }),
    work("Loose", 3, { inPortfolio: true }),
    { ...work("Not hers", 4), ownerId: ben.id },
  ]);

  const subject = await open(ana.id, { space: biology.id });
  expect(subject.inFile).toEqual(["First", "Second"]);
  expect(subject.others).toEqual(["Loose"]);
  expect(await open(ana.id, { best: "1" })).toMatchObject({
    inFile: ["Loose"],
    others: ["Second", "First"],
  });
  expect((await open(ana.id, {})).html).toContain("Pick at least one work to download.");
});
