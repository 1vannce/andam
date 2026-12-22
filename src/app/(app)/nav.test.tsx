import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { NavLinks, QuickAdd } from "./nav";

// The links and the More button, with how each is marked.
const marked = (pathname: string) =>
  [
    ...renderToStaticMarkup(<NavLinks pathname={pathname} />).matchAll(
      /<(a|button)\b([^>]*)>/g,
    ),
  ]
    .map(([, tag, attributes]) => ({
      name: tag === "button" ? "More" : attributes.match(/href="([^"]*)"/)![1],
      mark: attributes.match(/aria-current="([^"]*)"/)?.[1],
    }))
    .filter(({ mark }) => mark)
    .map(({ name, mark }) => `${name} ${mark}`);

describe("the menu marks where you are", () => {
  test.each([
    ["/", ["/ page"]],
    ["/spaces", ["/spaces page"]],
    ["/spaces/study-load", ["/spaces true"]],
    ["/notes", ["/notes page"]],
    // A new note is not in Saved work yet.
    ["/items/new", ["/notes true"]],
    ["/study", ["/study page"]],
    // What a phone keeps under More also marks More.
    ["/tasks", ["/tasks page", "More true"]],
    ["/formats", ["/formats page", "More true"]],
    ["/fill/1", ["/formats true", "More true"]],
    ["/items", ["/items page", "More true"]],
    ["/items/1", ["/items true", "More true"]],
    ["/settings/look", ["/settings true", "More true"]],
    ["/course", ["/settings true", "More true"]],
    ["/nope", []],
  ])("on %s", (pathname, expected) => {
    expect(marked(pathname)).toEqual(expected);
  });
});

test("the round + shows only on the pages to start from", () => {
  const shows = (pathname?: string) =>
    renderToStaticMarkup(<QuickAdd pathname={pathname} />) !== "";
  for (const path of ["/", "/spaces", "/notes", "/study", "/tasks"]) {
    expect(shows(path), path).toBe(true);
  }
  // Writing a note, a saved work or its quiz, filling in a format, and before it is known.
  for (const path of ["/items/new", "/items/1", "/fill/1", "/formats", "/spaces/1", undefined]) {
    expect(shows(path), String(path)).toBe(false);
  }
});
