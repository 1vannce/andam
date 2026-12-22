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

test("Settings explains each known field, and keeps a subject box that holds a value", () => {
  const html = renderToStaticMarkup(
    <SavedDetailsForm labels={labels} usedIn={usedIn} saved={{ Teacher: "Sample Teacher" }} />,
  );
  const [you, formats] = groupsOf(html);
  expect(you).toMatch(/^<details open=""/);
  expect(you).toContain("Your full name, as you write it on your work");
  expect(you).toContain("Used in: Sample format, Other format");
  // What changes per subject is one line with a link, outside the groups.
  expect(html).toContain("Teacher, course and group are filled on each subject&#x27;s page.");
  expect(html).toContain('href="/spaces"');
  expect(html).toMatch(/<textarea[^>]*>Sample Teacher<\/textarea>/);
  expect(formats).toContain("Used in: Own format");
  expect(placeholders(html)).toEqual(["Example: Sample Student", "Example: Sample Teacher"]);
});

test("Settings hides an empty subject box", () => {
  const html = renderToStaticMarkup(
    <SavedDetailsForm labels={labels} usedIn={usedIn} saved={{}} />,
  );
  expect(html).toContain("Teacher, course and group are filled on each subject&#x27;s page.");
  expect(textareas(html)).toEqual(["", ""]);
  expect(placeholders(html)).toEqual(["Example: Sample Student"]);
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

const pair = ["Teacher", "Name of Instructor"];
const textareas = (html: string) =>
  [...html.matchAll(/<textarea[^>]*>([^<]*)<\/textarea>/g)].map(([, text]) => text);

test("labels that ask for the same thing share one box", () => {
  const html = renderToStaticMarkup(
    <SavedDetailsForm
      labels={pair}
      usedIn={{ Teacher: ["Plan", "Both"], "Name of Instructor": ["Worksheet", "Both"] }}
      saved={{ "Name of Instructor": "Sample Teacher" }}
    />,
  );
  expect(textareas(html)).toEqual(["Sample Teacher"]);
  expect(html).toContain("Also fills: Name of Instructor");
  expect(html).toContain("Used in: Plan, Both, Worksheet");
});

test("two different saved values keep a box each, and say how to join them", () => {
  const html = renderToStaticMarkup(
    <SavedDetailsForm
      labels={pair}
      usedIn={{}}
      saved={{ Teacher: "Sample Teacher", "Name of Instructor": "Other Teacher" }}
    />,
  );
  expect(textareas(html)).toEqual(["Sample Teacher", "Other Teacher"]);
  expect(html).toContain("You saved something else for Name of Instructor.");
  expect(html).toContain("You saved something else for Teacher.");
  expect(html).not.toContain("Also fills");
});

test("a subject's one box shows every value Settings has for it", () => {
  const placeholdersFor = (fromSettings: Record<string, string>, labels = pair) =>
    placeholders(
      renderToStaticMarkup(
        <SavedDetailsForm
          labels={labels}
          usedIn={{}}
          saved={{}}
          spaceId="sample"
          fromSettings={fromSettings}
        />,
      ),
    );
  expect(placeholdersFor({ "Name of Instructor": "One" })).toEqual(["Settings: One"]);
  const both = { Teacher: "One", "Name of Instructor": "Two" };
  expect(placeholdersFor(both)).toEqual(["Settings: One / Two"]);
  expect(placeholdersFor(both, ["Name of Instructor"])).toEqual(["Settings: Two"]);
});

test("Save is the main button in Settings, and a second one on a subject's page", () => {
  const save = (spaceId?: string) =>
    renderToStaticMarkup(
      <SavedDetailsForm labels={labels} usedIn={usedIn} saved={{}} spaceId={spaceId} />,
    ).match(/<button[^>]*type="submit"[^>]*>/)![0];
  expect(save()).toContain("bg-primary ");
  expect(save("biology")).not.toContain("bg-primary ");
});
