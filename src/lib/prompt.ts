import type { TemplateSection } from "@/db/schema";

export type PromptInput = {
  template: { name: string; sections: TemplateSection[]; rules: string[] };
  spaceName?: string;
  details: string;
};

// Joins a template's parts and rules with the task into one prompt for any AI chat.
// Parts with `leaveBlank` belong to the user, so the AI is told to leave them empty.
export function buildPrompt({ template, spaceName, details }: PromptInput): string {
  const { name, sections, rules } = template;
  const blanks = sections.filter((section) => section.leaveBlank);

  const parts = sections.map(
    ({ title, instructions, leaveBlank }, i) =>
      `${i + 1}. ${title}${leaveBlank ? " (LEAVE BLANK, I fill this in myself)" : ""}\n   ${instructions}`,
  );

  const blankRules = [
    ...(blanks.length > 0
      ? [
          `Leave these parts as marked blanks, even if you could fill them: ${blanks.map((section) => section.title).join(", ")}. Keep the heading and any empty table, and write [BLANK: what goes here] where my own work goes.`,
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
    "## Files\nI attach my photos or files in this chat. If one is missing or you cannot read it, ask me before you start.",
  ];
  return blocks.filter(Boolean).join("\n\n");
}

const bullets = (lines: string[]) => lines.map((line) => `- ${line}`).join("\n");
