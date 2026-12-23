import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { AiShare } from "@/db/ai-turns";
import type { TemplateSection } from "@/lib/template-sections";
import { FillForm } from "./fill-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("./actions", () => ({ writeWithAi: vi.fn() }));

const draw = (
  ai: AiShare | null,
  sections: TemplateSection[] = [{ title: "Test items", instructions: "Write the items." }],
) =>
  renderToStaticMarkup(
    <FillForm
      userId="u"
      language={{ language: "en", languageMix: null }}
      template={{
        id: "t",
        kind: "quiz",
        name: "Quiz",
        sections,
        rules: [],
      }}
      spaces={[]}
      missingDetails={{}}
      headings={[]}
      files={{}}
      notes={[]}
      ai={ai}
    />,
  );
// The opening tag of the button with this text.
const button = (html: string, text: string) =>
  html.split("<button").find((part) => part.split("</button>")[0].includes(text))!.split(">")[0];

test("shows what is left today", () => {
  const html = draw({ left: 2, limit: 3, sharedUsedUp: false });
  expect(html).toContain("2 of 3 left today (Groq)");
  expect(html).not.toContain("used up for today");
  expect(button(html, ">Get a draft<")).not.toContain("disabled=");
});

test("says so when the app's total is used up, and Check and send still works", () => {
  const html = draw({ left: 0, limit: 3, sharedUsedUp: true });
  expect(html).toContain(
    "The free AI is used up for today. Use your own AI chat instead, or try again tomorrow.",
  );
  expect(html).not.toContain("left today (Groq)");
  expect(button(html, ">Get a draft<")).toContain("disabled=");
  expect(button(html, "Check and send")).not.toContain("disabled=");
});

test("shows no draft link when the built-in AI is off", () => {
  expect(draw(null)).not.toContain("Get a draft");
});

test("the draft is one closed link that says what is not sent", () => {
  const html = draw({ left: 2, limit: 3, sharedUsedUp: false });
  expect(button(html, "No AI app? Get a draft here")).toContain('aria-expanded="false"');
  expect(html).toMatch(/<section[^>]* hidden=""[^>]*>.*Your files and notes are not sent/);
});

test("a format that needs the user's own results says why there is no draft", () => {
  const share = { left: 2, limit: 3, sharedUsedUp: false };
  const sections = [{ title: "Data", instructions: "Copy it.", blank: "result" as const }];
  const html = draw(share, sections);
  expect(html).toContain("This format needs your own results");
  expect(html).not.toContain("Get a draft");
  // With the built-in AI off there is nothing to explain.
  expect(draw(null, sections)).not.toContain("This format needs your own results");
});
