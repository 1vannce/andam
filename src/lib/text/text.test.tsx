import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { Say, SayMessage } from "@/components/say";
import { MAX_DETAIL_LENGTH } from "@/lib/saved-details";
import { MAX_CAPTION_LENGTH, MAX_PHOTOS, MAX_WORK_LENGTH } from "@/lib/work";
import { TEXT, say, translateMessage } from ".";
import { en } from "./en";

describe("app text", () => {
  test("every language has every line, none of them empty", () => {
    for (const strings of Object.values(TEXT)) {
      expect(Object.keys(strings).sort()).toEqual(Object.keys(en).sort());
      for (const line of Object.values(strings)) {
        if (typeof line === "string") expect(line.trim()).not.toBe("");
      }
    }
  });

  test("says subjects and formats, never Spaces or templates", () => {
    // The server writes this one, and the English line must match it word for word.
    const fromServer = en["msg.spaceName"];
    for (const strings of Object.values(TEXT)) {
      for (const line of Object.values(strings)) {
        const fill = line as string | ((...args: unknown[]) => string);
        const text = typeof fill === "function" ? fill("x", "x") : fill;
        if (text !== fromServer) expect(text).not.toMatch(/\bspaces?\b|\btemplates?\b/i);
      }
    }
  });

  test("fills in counts and names", () => {
    expect(say("en", "files.added", 1)).toBe("1 file added.");
    expect(say("en", "files.added", 3)).toBe("3 files added.");
    expect(say("ceb", "spaces.archiveNamed", "Biology")).toBe(
      "I-archive ang Biology",
    );
  });

  test("writes due dates in each language", () => {
    expect(say("en", "tasks.due", "2026-12-31", "2026-12-17")).toBe(
      "Due Thu, Dec 31",
    );
    expect(say("tl", "tasks.due", "2026-12-31", "2026-12-17")).toBe("Deadline Huw, Dis 31");
    expect(say("ceb", "tasks.overdue", "2027-01-03", "2026-12-17")).toBe(
      "Lapas na: Dom, Ene 3, 2027",
    );
  });

  test("the server's limits match the messages about them", () => {
    expect(en["msg.workLength"]).toContain(
      MAX_WORK_LENGTH.toLocaleString("en-US"),
    );
    expect(en["msg.captionLength"]).toContain(String(MAX_CAPTION_LENGTH));
    expect(en["msg.tooManyPhotos"]).toContain(String(MAX_PHOTOS));
    expect(en["msg.detailLength"]).toContain(String(MAX_DETAIL_LENGTH));
  });
});

describe("a message from the server", () => {
  test("stays as it is in English", () => {
    expect(translateMessage("en", "Not saved. Please try again.")).toBe(
      "Not saved. Please try again.",
    );
  });

  test("is given in the user's language", () => {
    expect(translateMessage("tl", "Not saved. Please try again.")).toBe(
      TEXT.tl["msg.notSaved"],
    );
  });

  test("keeps the file name in front of it", () => {
    expect(translateMessage("ceb", "notes.pdf: This file is empty.")).toBe(
      `notes.pdf: ${TEXT.ceb["msg.fileEmpty"]}`,
    );
    expect(
      translateMessage("ceb", "a: b.jpg: use a JPG, PNG or WebP photo."),
    ).toBe(`a: b.jpg: ${TEXT.ceb["msg.usePhoto"]}`);
  });

  test("stays in English when it is not known", () => {
    expect(translateMessage("ceb", "Something new.")).toBe("Something new.");
  });
});

describe("<Say>", () => {
  test("sends each language, sharing a line when it is the same", () => {
    const html = renderToStaticMarkup(<Say k="nav.settings" />);
    expect(html).toBe("Settings");
  });

  test("marks which language each line is in", () => {
    const html = renderToStaticMarkup(<Say k="common.save" />);
    expect(html).toBe(
      '<span data-say="en">Save</span><span data-say="ceb tl">I-save</span>',
    );
  });

  test("translates server messages too", () => {
    const html = renderToStaticMarkup(
      <SayMessage message="This file is empty." />,
    );
    expect(html).toContain('data-say="en">This file is empty.');
    expect(html).toContain(TEXT.tl["msg.fileEmpty"]);
  });
});
