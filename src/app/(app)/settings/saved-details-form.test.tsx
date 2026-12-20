import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { SavedDetailsForm } from "./saved-details-form";

vi.mock("./actions", () => ({ saveDetails: vi.fn() }));
vi.mock("../spaces/actions", () => ({ saveSpaceDetails: vi.fn() }));

const labels = ["Name", "Teacher", "Sample label"];
const usedIn = { Name: ["Sample format", "Other format"], "Sample label": ["Own format"] };

// Each group's markup, in the order on the screen.
const groupsOf = (html: string) => html.match(/<details.*?<\/details>/g)!;
const placeholders = (html: string) =>
  [...html.matchAll(/placeholder="([^"]*)"/g)].map(([, text]) => text);

test("Settings explains each known field, and keeps a closed group's fields", () => {
  const html = renderToStaticMarkup(
    <SavedDetailsForm labels={labels} usedIn={usedIn} saved={{ Teacher: "Sample Teacher" }} />,
  );
  const [you, subject, formats] = groupsOf(html);
  expect(you).toMatch(/^<details open=""/);
  expect(you).toContain("Your full name, as you write it on your work");
  expect(you).toContain("Used in: Sample format, Other format");
  expect(subject).toMatch(/^<details>/);
  expect(subject).toContain("Best filled on each subject");
  expect(subject).toMatch(/<textarea[^>]*>Sample Teacher<\/textarea>/);
  expect(formats).toContain("Used in: Own format");
  expect(placeholders(html)).toEqual(["Example: Sample Student", "Example: Sample Teacher"]);
});

test("a subject shows the value in Settings, and the example only without one", () => {
  const html = renderToStaticMarkup(
    <SavedDetailsForm
      labels={labels}
      usedIn={usedIn}
      saved={{}}
      spaceId="sample"
      fromSettings={{ Name: "Sample Person" }}
    />,
  );
  const [subject, you, formats] = groupsOf(html);
  expect(subject).toMatch(/^<details open=""/);
  expect(you).toMatch(/^<details>/);
  expect(you).toContain("Andam uses Settings for these, unless you fill one here.");
  expect(formats).toMatch(/^<details>/);
  expect(placeholders(html)).toEqual([
    "Example: Sample Teacher",
    "Settings: Sample Person",
    "Not saved in Settings",
  ]);
});
