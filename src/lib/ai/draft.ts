import type { TemplateSection } from "@/lib/template-sections";

// Why a format gets no draft from the built-in AI, as a "msg." line, or undefined when it can
// have one. The AI reads only the typed task. So there is none for a format with a part for the
// user's own results, nor for one whose words say to work only from what is attached.
// The page shows the line in place of the link, and the server checks it again.
export function whyNoDraft({
  sections,
  rules,
}: {
  sections: TemplateSection[];
  rules: string[];
}): string | undefined {
  if (sections.some(({ blank }) => blank === "result")) {
    return "This format needs your own results, which a draft here cannot see.";
  }
  const lines = [...sections.map(({ instructions }) => instructions), ...rules];
  if (lines.some(needsFile)) {
    return "This format works from your file, which a draft here cannot see.";
  }
}

// "Work only from the module the user attaches", but not "... attaches or pastes", "... attached or pasted", nor "... or
// names as the topic": what is typed is enough for those.
function needsFile(line: string): boolean {
  const source = /\bonly from\b[^.]*/i.exec(line)?.[0] ?? "";
  return /\battach/i.test(source) && !/\b(paste[sd]?|topic)\b/i.test(source);
}
