import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { NavLinks, QuickAdd, SettingsLink } from "./nav";

// The links and the More button, with how each is marked.
const marked = (pathname: string, itemTab?: string) =>
  [
    ...renderToStaticMarkup(<NavLinks pathname={pathname} itemTab={itemTab} />).matchAll(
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
    ["/formats", ["/formats page"]],
    ["/fill/1", ["/formats true"]],
    ["/study", ["/study page"]],
    // A new note is not in Saved work yet.
    ["/items/new", ["/study true"]],
    // What a phone keeps under More also marks More.
    ["/tasks", ["/tasks page", "More true"]],
    ["/items", ["/items page", "More true"]],
    // A phone marks the gear for these, not More.
    ["/settings/look", ["/settings true"]],
    ["/course", ["/settings true"]],
    ["/nope", []],
  ])("on %s", (pathname, expected) => {
    expect(marked(pathname)).toEqual(expected);
  });

  test("on an opened note or other saved work, once it is known which", () => {
    expect(marked("/items/1")).toEqual([]);
    expect(marked("/items/1", "/study")).toEqual(["/study true"]);
    expect(marked("/items/1", "/items")).toEqual(["/items true", "More true"]);
    // Only for its own page.
    expect(marked("/tasks", "/study")).toEqual(["/tasks page", "More true"]);
  });
});

test("a phone's bar has five tabs, and the side menu has the rest too", () => {
  const html = renderToStaticMarkup(<NavLinks pathname="/" />);
  const links = [...html.matchAll(/<li class="([^"]*)"><a [^>]*href="([^"]*)"/g)];
  const onPhone = links.filter(([, classes]) => !classes.includes("max-md:hidden"));
  // With More, that is five.
  expect(onPhone.map(([, , href]) => href)).toEqual(["/", "/spaces", "/formats", "/study"]);
  expect(links.map(([, , href]) => href)).toEqual([
    "/",
    "/spaces",
    "/formats",
    "/study",
    "/tasks",
    "/items",
    "/settings",
  ]);
});

test("on a phone, the gear is marked while Settings is open", () => {
  const mark = (pathname?: string) =>
    renderToStaticMarkup(<SettingsLink pathname={pathname} />).match(/aria-current="([^"]*)"/)?.[1];
  expect(mark("/settings")).toBe("page");
  expect(mark("/settings/look")).toBe("true");
  expect(mark("/course")).toBe("true");
  expect(mark("/study")).toBeUndefined();
  expect(mark()).toBeUndefined();
});

test("the round + shows only on Home", () => {
  const shows = (pathname?: string) =>
    renderToStaticMarkup(<QuickAdd pathname={pathname} />) !== "";
  expect(shows("/")).toBe(true);
  // Also not before it is known.
  for (const path of ["/spaces", "/study", "/tasks", "/formats", "/items/new", "/fill/1", undefined]) {
    expect(shows(path), String(path)).toBe(false);
  }
});
