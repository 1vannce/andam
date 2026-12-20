import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { NO_SAVED_PARTS } from "@/lib/saved-details";
import { Together } from "./together";

const piece = (text: string) => ({ text, parts: [], photos: [], saved: NO_SAVED_PARTS });

test("lists the subject's works to tick, and offers no download until one is ticked", () => {
  const html = renderToStaticMarkup(
    <Together
      spaceName="Biology"
      works={[
        { id: "a", title: "Part 1", piece: piece("One") },
        { id: "b", title: "Part 2", piece: piece("Two") },
      ]}
      more={null}
      formulas={{}}
    />,
  );
  expect(html).toContain("Part 1");
  expect(html).toContain("Part 2");
  expect(html).toContain("Tick at least one work to download.");
  expect(html).not.toContain("Download PDF file");
  expect(html).toContain('value="Biology"');
});

test("says when only the newest works are shown", () => {
  const html = renderToStaticMarkup(
    <Together spaceName="Biology" works={[]} more={40} formulas={{}} />,
  );
  expect(html).toContain("Only the 40 most recent works are shown.");
});
