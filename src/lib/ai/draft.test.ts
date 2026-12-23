import { expect, test } from "vitest";
import { STARTING_FORMATS } from "@/lib/template-sections";
import { en } from "@/lib/text/en";
import { whyNoDraft } from "./draft";

const why = (kind: string) => whyNoDraft(STARTING_FORMATS.find((one) => one.kind === kind)!);

test.each(["lab-worksheet", "networking-lab", "class-record"])(
  "no draft for %s, which needs the user's own results",
  (kind) => expect(why(kind)).toBe(en["msg.noDraftResults"]),
);

test.each(["simple-notes", "reviewer"])(
  "no draft for %s, which works only from an attached file",
  (kind) => expect(why(kind)).toBe(en["msg.noDraftFile"]),
);

// A typed topic is enough for these, and photos are added later.
test.each(["quiz", "flashcards", "letter", "plates-list"])("a draft for %s", (kind) =>
  expect(why(kind)).toBeUndefined(),
);
