import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { FormatCheck } from "./format-check";
import { toDraft } from "./format-draft";

test("the check says who fills each part, with a way back to each", () => {
  const html = renderToStaticMarkup(
    <FormatCheck
      draft={toDraft({
        name: "Reaction paper",
        sections: [
          { title: "Header", instructions: "x", blank: "saved", fields: ["Name", "Date"] },
          { title: "Summary", instructions: "Retell it." },
          { title: "Readings", instructions: "A table.", blank: "result" },
          { title: "Cover", instructions: "A photo.", blank: "file" },
        ],
        rules: ["One page.", "Be short."],
      })}
      onChange={vi.fn()}
    />,
  );
  const parts = html.split("<li").slice(1);
  expect(parts[0]).toContain("Filled from your saved details: Name, Date.");
  expect(parts[1]).toContain("The AI writes this.");
  expect(parts[1]).not.toContain("border-dashed");
  expect(parts[2]).toContain("the AI copies them exactly.");
  expect(parts[3]).toContain("Your own photos go here.");
  expect(html).toContain("Extra reminders: 2");
  const back = [...html.matchAll(/aria-label="Change: ([^"]*)"/g)].map(([, what]) => what);
  expect(back).toEqual([
    "Name of this format",
    "Header",
    "Summary",
    "Readings",
    "Cover",
    "Extra reminders for the AI",
  ]);
});
