import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { AiShare } from "@/db/ai-turns";
import { SampleForm } from "./sample-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./actions", () => ({ formatFromSample: vi.fn() }));
vi.mock("../actions", () => ({}));

// The words that describe the button with this name, and whether it is off.
function button(html: string, name: string) {
  const [, attributes] = [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].find(([, , inside]) =>
    inside.includes(name),
  )!;
  const ids = /aria-describedby="([^"]*)"/.exec(attributes)![1].split(" ");
  return {
    isOff: / disabled=""/.test(attributes),
    why: ids
      .map((id) => html.split(` id="${id}"`)[1].split("</p>")[0].replace(/^[^>]*>|<[^>]*>/g, ""))
      .join(""),
  };
}
const draw = (share: AiShare | null) =>
  renderToStaticMarkup(<SampleForm userId="ana" initialShare={share} />);

test("each button that is off says why", () => {
  const html = draw({ left: 3, limit: 20, sharedUsedUp: false });
  const needsText = { isOff: true, why: expect.stringContaining("Paste text or pick a file first.") };
  expect(button(html, "Find the parts")).toEqual(needsText);
  expect(button(html, "Copy prompt")).toEqual(needsText);
  expect(button(html, "Show me the parts")).toEqual({
    isOff: true,
    why: expect.stringContaining("Paste the whole reply from your AI chat."),
  });
});

test("with no AI answers left, the button says so and not that text is missing", () => {
  const html = draw({ left: 0, limit: 20, sharedUsedUp: false });
  expect(button(html, "Find the parts").why).toContain("You used all of today");
});

test("when the AI answers everyone shares are used up, the button is described by that line", () => {
  const html = draw({ left: 0, limit: 20, sharedUsedUp: true });
  expect(button(html, "Find the parts").why).toContain("The AI help everyone shares is used up");
});

test("with the built-in AI off, only the way through her own AI chat shows", () => {
  const html = draw(null);
  expect(html).not.toContain("Find the parts");
  expect(html).toContain("Copy prompt");
  expect(html).toContain("Show me the parts");
});
