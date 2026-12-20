import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentProps, ReactElement } from "react";
import { expect, test, vi } from "vitest";
import { queryAsUser } from "@/db";
import { NO_SAVED_PARTS } from "@/lib/saved-details";
import TogetherPage from "./page";
import { Together } from "./together";

vi.mock("@/db", () => ({ queryAsUser: vi.fn() }));

const piece = (text: string) => ({ text, parts: [], photos: [], saved: NO_SAVED_PARTS });

test("lists the subject's works to tick, and offers no download until one is ticked", () => {
  const html = renderToStaticMarkup(
    <Together
      spaceName="Biology"
      works={[
        { id: "a", title: "Part 1", piece: piece("One") },
        { id: "b", title: "Part 2", piece: piece("Two") },
      ]}
      more={null}
      formulas={{}}
    />,
  );
  expect(html).toContain("Part 1");
  expect(html).toContain("Part 2");
  expect(html).toContain("Tick at least one work to download.");
  expect(html).not.toContain("Download PDF file");
  expect(html).toContain('value="Biology"');
});

test("says when only the newest works are shown", () => {
  const html = renderToStaticMarkup(
    <Together spaceName="Biology" works={[]} more={40} formulas={{}} />,
  );
  expect(html).toContain("Only the 40 most recent works are shown.");
});

test("each work keeps its own details, and the subject's win over Settings", async () => {
  const section = {
    title: "Header",
    instructions: "",
    required: true,
    blank: "saved",
    fields: ["Name of Student", "Name of Instructor"],
  };
  const work = (id: string, details: Record<string, string>) => ({
    id,
    title: id,
    work: { text: "Text", parts: [section], photos: [], savedOn: "2026-12-18", details },
  });
  vi.mocked(queryAsUser).mockResolvedValue({
    space: { name: "Biology", details: { Teacher: "Subject Teacher" } },
    works: [work("new", {}), work("old", { Teacher: "Teacher that day" })],
    more: false,
    profile: { details: { Name: "Sample Student", "Name of Instructor": "Settings Teacher" } },
    usedTemplates: [],
    placedFiles: [],
  });

  // The page's only child loads the works, then draws the list.
  const params = Promise.resolve({ spaceId: crypto.randomUUID() });
  const page = TogetherPage({ params, searchParams: Promise.resolve({}) });
  type Drawn = ReactElement<{ children: ReactElement[] }>;
  const load = page.props.children as ReactElement<object, (props: object) => Promise<Drawn>>;
  const drawn = await load.type(load.props);
  const { works } = drawn.props.children[1].props as ComponentProps<typeof Together>;

  const [newer, older] = works.map(({ piece }) => JSON.stringify(piece.saved));
  expect(newer).toContain("Sample Student");
  expect(newer).toContain("Subject Teacher");
  expect(newer).not.toContain("Settings Teacher");
  expect(older).toContain("Teacher that day");
  expect(older).not.toContain("Subject Teacher");
});
