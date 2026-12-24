import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  MAX_PART_INSTRUCTIONS,
  MAX_PART_TITLE,
  MAX_PARTS,
  MAX_RULE,
  MAX_RULES,
} from "@/app/(app)/formats/limits";
import { Say, SayMessage } from "@/components/say";
import { MAX_COURSE_NAME } from "@/app/(app)/course/limits";
import { MAX_DETAIL_LENGTH } from "@/lib/saved-details";
import { MAX_MEETINGS, MAX_SUBJECTS } from "@/lib/study-load";
import { MAX_CAPTION_LENGTH, MAX_PHOTOS, MAX_WORK_LENGTH } from "@/lib/work";
import { PLAIN, TEXT, say, translateMessage } from ".";
import { en } from "./en";

const lineOf = (line: unknown) =>
  typeof line === "function" ? (line as (...a: string[]) => string)("x", "x") : (line as string);

// Words that mark a line as one of the Bisaya touches. Add any new Bisaya word here.
const BISAYA = /\b(Kumusta|Andam na|Wala|pay|kay|karon|buluhaton)\b/;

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
    for (const strings of Object.values(TEXT)) {
      for (const line of Object.values(strings)) {
        const fill = line as string | ((...args: unknown[]) => string);
        const text = typeof fill === "function" ? fill("x", "x") : fill;
        expect(text).not.toMatch(/\bspaces?\b|\btemplates?\b/i);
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

  test("a study set's task names only what is in the set", () => {
    const task = (notes: boolean, files: boolean) => say("en", "sets.task", "Biology", notes, files);
    expect(task(true, true)).toBe(
      "Help me study for Biology. Use my notes and the files I attach.",
    );
    expect(task(true, false)).toBe("Help me study for Biology. Use my notes.");
    expect(task(false, true)).toBe("Help me study for Biology. Use the files I attach.");
    expect(task(false, false)).toBe("Help me study for Biology.");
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
    expect(en["msg.partLength"]).toContain(String(MAX_PART_INSTRUCTIONS));
    expect(en["msg.ruleLength"]).toContain(String(MAX_RULE));
    expect(en["msg.tooManyRules"]).toContain(String(MAX_RULES));
    expect(en["msg.partTitleLength"]).toContain(String(MAX_PART_TITLE));
    expect(en["msg.tooManyParts"]).toContain(String(MAX_PARTS));
    expect(en["msg.courseNameLength"]).toContain(String(MAX_COURSE_NAME));
    expect(en["msg.loadMany"]).toContain(String(MAX_SUBJECTS));
    expect(en["msg.loadTimes"]).toContain(String(MAX_MEETINGS));
  });

  test("a name or number put in a line shows in every language", () => {
    const given = ["Ⓐ1", "Ⓑ2", "Ⓒ3"];
    for (const [key, line] of Object.entries(en)) {
      if (typeof line !== "function") continue;
      let english: string;
      try {
        english = (line as (...a: string[]) => string)(...given);
      } catch {
        // A line that reads a date or a number cannot take a made-up value.
        continue;
      }
      const shown = given.filter((value) => english.includes(value));
      for (const strings of Object.values(TEXT)) {
        const other = (strings as Record<string, unknown>)[key] as (...a: string[]) => string;
        for (const value of shown) expect(other(...given), key).toContain(value);
      }
    }
  });
});

describe("Bisaya touches", () => {
  test("every English line with Bisaya in it has a plain one", () => {
    // The note on the switch quotes a Bisaya line on purpose.
    const withBisaya = (Object.keys(en) as (keyof typeof en)[]).filter(
      (key) => key !== "language.touchesNote" && BISAYA.test(lineOf(en[key])),
    );
    expect(withBisaya.sort()).toEqual(Object.keys(PLAIN.en).sort());
  });

  test("plain lines have no Bisaya in English or Tagalog", () => {
    for (const line of Object.values(PLAIN.en)) {
      expect(lineOf(line)).not.toMatch(BISAYA);
    }
    for (const line of Object.values(PLAIN.tl)) {
      expect(lineOf(line)).not.toMatch(/\b(Andam|karon|buluhaton|pay|kay)\b/);
    }
  });

  test("off gives the plain line, and on gives the line as it was", () => {
    expect(say("en", "home.question")).toBe("Andam na ka?");
    expect(say("en-plain", "home.question")).toBe("Ready?");
    expect(say("en", "home.greeting", "Ana")).toBe("Kumusta, Ana!");
    expect(say("en-plain", "home.greeting", "Ana")).toBe("Hi, Ana!");
    expect(say("en-plain", "home.greeting", "")).toBe("Hi!");
    expect(say("tl", "fill.copied")).toMatch(/^Andam na!/);
    expect(say("tl-plain", "fill.copied")).toMatch(/^Handa na!/);
    expect(say("tl-plain", "home.greeting", "Ana")).toBe("Kumusta, Ana!");
  });

  test("Bisaya reads the same either way", () => {
    expect(PLAIN.ceb).toEqual({});
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(lineOf(TEXT.ceb[key])).toBe(lineOf(PLAIN.ceb[key] ?? TEXT.ceb[key]));
    }
  });

  test("a line with no Bisaya in it is the same with the touches off", () => {
    expect(say("en-plain", "common.save")).toBe("Save");
    expect(translateMessage("tl-plain", "Not saved. Please try again.")).toBe(
      TEXT.tl["msg.notSaved"],
    );
    expect(translateMessage("en-plain", "Not saved. Please try again.")).toBe(
      "Not saved. Please try again.",
    );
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

  test("marks a line that changes with the Bisaya touches", () => {
    const html = renderToStaticMarkup(<Say k="home.question" />);
    expect(html).toBe(
      '<span data-say="en-on ceb">Andam na ka?</span>' +
        '<span data-say="en-plain">Ready?</span>' +
        '<span data-say="tl">Handa ka na?</span>',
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
