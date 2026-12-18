import type { BlankKind, TemplateSection } from "./template-sections";

export type PromptInput = {
  template: { name: string; sections: TemplateSection[]; rules: string[] };
  spaceName?: string;
  details: string;
};

// What each part's line in the format says, by who fills it.
const MARKS: Record<BlankKind, string> = {
  saved: " (LEAVE BLANK, my saved details go here)",
  file: " (LEAVE BLANK, my own photos go here)",
  result: " (COPY EXACTLY, my own results go here)",
};

// Joins a template's parts and rules with the task into one prompt for any AI chat.
// Parts with a `blank` kind belong to the user: the AI leaves them empty, or for
// "result" copies the user's own data exactly. See docs/formats.md, "Blank parts".
export function buildPrompt({ template, spaceName, details }: PromptInput): string {
  const { name, sections, rules } = template;
  const titles = (kind: BlankKind) =>
    sections.filter((section) => section.blank === kind).map(({ title }) => title);
  const saved = sections.flatMap((section) =>
    section.blank === "saved" ? [section] : [],
  );
  const files = titles("file");
  const results = titles("result");

  const parts = sections.map(
    ({ title, instructions, blank }, i) =>
      `${i + 1}. ${title}${blank ? MARKS[blank] : ""}\n   ${instructions}`,
  );

  const blankRules = [
    ...(saved.length > 0
      ? [
          `These parts hold my saved details: ${saved.map(({ title, fields }) => `${title} (${fields.join(", ")})`).join("; ")}. Write only the labels in parentheses, each with the detail I typed in my task, or a marked blank such as "${saved[0].fields[0]}: [BLANK: ${saved[0].fields[0]}]" when I did not type it. Never guess them.`,
        ]
      : []),
    ...(files.length > 0
      ? [
          `My own photos go in these parts: ${files.join(", ")}. Keep the heading and write [BLANK: photo of what goes here]. Never describe, draw or make up a picture.`,
        ]
      : []),
    ...(results.length > 0
      ? [
          `Copy my own results into these parts exactly as they are in the photo or file I attach: ${results.join(", ")}. Copy every number, unit and word as written. Do not round, fix, convert, fill a gap or add a row. If I did not attach them, or you cannot read a value, keep the heading and any empty table, and write [BLANK: what is missing] there.`,
          "Anything that uses my results, such as computations, answers or a conclusion, uses only the values copied there. Where they are missing, write [BLANK: needs my results] instead.",
        ]
      : []),
    "Never make up readings, observations or results, not even as a simulation, an example or a sample value. Use only what I typed here or attached.",
    "If another part needs a reading, an observation or a result that I did not give, write [BLANK: what is missing] there too.",
    "Do the same for any other detail you do not have, such as a name or a date.",
  ];

  const blocks = [
    `Make this for me: ${name}. Follow the format, the rules and the blanks below exactly. Where they say "the user", they mean me.`,
    `## My task\n${spaceName ? `For: ${spaceName}\n` : ""}${details.trim()}`,
    sections.length > 0 &&
      `## Format\nWrite these parts, in this order.\n${parts.join("\n")}`,
    rules.length > 0 && `## Rules\n${bullets(rules)}`,
    `## Blanks\n${bullets(blankRules)}`,
    "## Writing\nUse Markdown for headings, lists and tables. Write formulas as plain text with signs such as x², ÷ and √, never as LaTeX code.",
    [
      "## Files\nI attach my photos or files in this chat. If one is missing or you cannot read it, ask me before you start.",
      files.length > 0 &&
        `I add the photos for ${files.join(", ")} myself, so they are not attached here. Do not ask for them.`,
      results.length > 0 &&
        `My results for ${results.join(", ")} may not be ready yet. If they are not attached, leave those parts blank as above, without asking.`,
    ]
      .filter(Boolean)
      .join(" "),
  ];
  return blocks.filter(Boolean).join("\n\n");
}

const bullets = (lines: string[]) => lines.map((line) => `- ${line}`).join("\n");
