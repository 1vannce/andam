import { expect, test } from "vitest";
import { STARTING_FORMATS } from "@/lib/template-sections";
import { en } from "@/lib/text/en";
import { whyNoDraft } from "./draft";

const why = (kind: string) => whyNoDraft(STARTING_FORMATS.find((one) => one.kind === kind)!);

test.each(["lab-worksheet", "networking-lab", "class-record"])(
  "no draft for %s, which needs the user's own results",
  (kind) => expect(why(kind)).toBe(en["msg.noDraftResults"]),
);

test("no draft for a format that works only from an attached file", () => {
  const rules = ["Work only from the module the user attaches."];
  expect(whyNoDraft({ sections: [], rules })).toBe(en["msg.noDraftFile"]);
});

test("a draft for a format that also takes pasted text", () => {
  for (const words of ["attached or pasted", "attached or that she pastes"]) {
    const rules = [`Work only from the module ${words}.`];
    expect(whyNoDraft({ sections: [], rules })).toBeUndefined();
  }
});

// A pasted module or a typed topic is enough for these, and photos are added later.
test.each(["simple-notes", "reviewer", "quiz", "flashcards", "letter", "plates-list"])("a draft for %s", (kind) =>
  expect(why(kind)).toBeUndefined(),
);
