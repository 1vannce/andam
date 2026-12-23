import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { useStored } from "@/lib/device-store";
import { MakeFromWork } from "./make-from-work";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./actions", () => ({ makeFromWork: vi.fn() }));
vi.mock("@/lib/device-store", async (original) => ({
  ...(await original<typeof import("@/lib/device-store")>()),
  useStored: vi.fn(),
}));

// The tick that says she is 18 or older.
const tick = (stored: string | null) => vi.mocked(useStored).mockReturnValue(stored);
beforeEach(() => tick("1"));

const share = (left: number, sharedUsedUp = false) => ({ left, limit: 5, sharedUsedUp });
const draw = (props: Partial<Parameters<typeof MakeFromWork>[0]> = {}) =>
  renderToStaticMarkup(
    <MakeFromWork workId="w" text="Notes" userId="ana" today={share(3)} {...props} />,
  );
const off = (html: string) => html.match(/<button[^>]* disabled=""/g)?.length ?? 0;

test("shows its buttons openly, with what goes to the AI above them", () => {
  const html = draw();
  expect(html).not.toContain("<details");
  expect(html).toContain("3 of 5 left today (Groq)");
  expect(html).toContain("Make a quiz");
  expect(html.indexOf("to Groq, a free AI service")).toBeGreaterThan(0);
  expect(html.indexOf("to Groq, a free AI service")).toBeLessThan(html.indexOf("Make flashcards"));
  expect(html).not.toContain("I am 18 or older");
  expect(off(html)).toBe(0);
});

test("says a work is too long instead of offering the buttons", () => {
  const html = draw({ text: "x".repeat(12_001) });
  expect(html).toContain("too long for the free AI");
  expect(html).not.toContain("Make a quiz");
});

test("both buttons are off with none left today, before any try", () => {
  expect(off(draw({ today: share(0) }))).toBe(2);
  const html = draw({ today: share(0, true) });
  expect(off(html)).toBe(2);
  expect(html).toContain("The free AI is used up for today");
});

test("both work when the count failed, and wait while it is on its way", () => {
  expect(off(draw({ today: null }))).toBe(0);
  expect(off(draw({ userId: undefined, today: undefined }))).toBe(2);
});

test("without the tick, both are off and the box says why", () => {
  tick(null);
  const html = draw();
  expect(off(html)).toBe(2);
  expect(html).toContain("I am 18 or older");
  expect(html).toContain("The AI service, Groq, asks for this.");
  expect(html).toContain("to your own AI chat still works");
});
