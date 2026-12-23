import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { AiShare } from "@/db/ai-turns";
import { FillForm } from "./fill-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("./actions", () => ({ writeWithAi: vi.fn() }));

const draw = (ai: AiShare | null) =>
  renderToStaticMarkup(
    <FillForm
      userId="u"
      language={{ language: "en", languageMix: null }}
      template={{
        id: "t",
        kind: "quiz",
        name: "Quiz",
        sections: [{ title: "Test items", instructions: "Write the items." }],
        rules: [],
      }}
      spaces={[]}
      missingDetails={{}}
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
  expect(html).toContain("2 of 3 AI answers left today.");
  expect(html).not.toContain("everyone shares");
  expect(button(html, "Write it here")).not.toContain("disabled=");
});

test("says so when the app's total is used up, and Check and send still works", () => {
  const html = draw({ left: 0, limit: 3, sharedUsedUp: true });
  expect(html).toContain(
    "The AI help everyone shares is used up for today. Use your own AI chat instead, or try again tomorrow.",
  );
  expect(html).not.toContain("AI answers left today");
  expect(button(html, "Write it here")).toContain("disabled=");
  expect(button(html, "Check and send")).not.toContain("disabled=");
});

test("shows no AI help when it is off", () => {
  expect(draw(null)).not.toContain("Write it here");
});
