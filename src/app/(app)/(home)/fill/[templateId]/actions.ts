"use server";

import { eq } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { queryAsUser, releaseAiTurn } from "@/db";
import { describeError } from "@/db/describe-error";
import { spaces, templates } from "@/db/schema";
import { aiProvider, aiSettings } from "@/lib/ai";
import { reserveTurn, startOfDay } from "@/lib/ai/usage";
import { buildPrompt } from "@/lib/prompt";
import { requireUser } from "@/lib/session";
import { readSections } from "@/lib/template-sections";

// The task can be longer for Copy prompt. Groq's free plan reads about 8,000 tokens
// a minute, prompt and answer together.
const MAX_TASK = 12_000;

const inputSchema = z.object({
  templateId: z.uuid("This is no longer here. Reload the page."),
  spaceId: z.uuid("This is no longer here. Reload the page.").nullable(),
  details: z
    .string()
    .trim()
    .min(1, "Type what the task is.")
    .max(MAX_TASK, "Use 12,000 characters or fewer for AI help."),
});

// `answer` is the AI's text, for the user to check and save. `left` is what remains
// of today's limit. `error` is a sentence to show, written as a "msg." line.
export type AiHelpResult = {
  answer?: string;
  cut?: boolean;
  left?: number;
  error?: string;
};

const MESSAGES = {
  off: "AI help is off for now. Copy the prompt and paste it in your AI chat.",
  usedUp: "You used all of today's AI help. Copy the prompt and paste it in your AI chat.",
  busy: "The free AI is busy right now. Try again in a minute, or copy the prompt.",
  tooLong: "This task is too long for AI help. Make it shorter, or copy the prompt.",
  failed: "AI help did not work this time. Try again, or copy the prompt.",
  gone: "This is no longer here. Reload the page.",
};

// Builds the same prompt as "Copy prompt" on the server, from the user's own format,
// subject and settings, and sends it to the AI as text only. Nothing from the
// browser goes to the AI but the typed task.
export async function writeWithAi(input: unknown): Promise<AiHelpResult> {
  const user = await requireUser();
  const settings = aiSettings();
  const provider = aiProvider();
  if (!provider) return { error: MESSAGES.off };

  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { templateId, spaceId, details } = parsed.data;

  let loaded;
  try {
    loaded = await queryAsUser(async (tx) => ({
      template: await tx.query.templates.findFirst({
        columns: { name: true, kind: true, sections: true, rules: true },
        where: eq(templates.id, templateId),
      }),
      space: spaceId
        ? await tx.query.spaces.findFirst({
            columns: { name: true },
            where: eq(spaces.id, spaceId),
          })
        : undefined,
      profile: await tx.query.profiles.findFirst({
        columns: { language: true, languageMix: true },
      }),
    }));
  } catch (error) {
    unstable_rethrow(error);
    console.error("AI help could not read the format.", describeError(error));
    return { error: MESSAGES.failed };
  }
  const { template, space, profile } = loaded;
  if (!template || (spaceId && !space)) return { error: MESSAGES.gone };

  // The turn is taken before the AI is asked, so tries at the same moment cannot
  // pass the limit together. A try that gets no answer gives it back.
  let turn;
  try {
    turn = await queryAsUser((tx) =>
      reserveTurn(tx, user.id, startOfDay(settings.timeZone), settings.limit),
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("AI help could not take a turn.", describeError(error));
    return { error: MESSAGES.failed };
  }
  if (!turn) return { error: MESSAGES.usedUp, left: 0 };
  const left = settings.limit - turn.used;

  const prompt = buildPrompt({
    template: {
      name: template.name,
      sections: readSections(template.kind, template.sections),
      rules: template.rules,
    },
    spaceName: space?.name,
    details,
    language: {
      language: profile?.language ?? "en",
      languageMix: profile?.languageMix ?? null,
    },
    filesAttached: false,
  });

  const result = await provider.answer(prompt);
  if (result.status === "ok") return { answer: result.text, cut: result.cut, left };

  let back = left;
  try {
    await releaseAiTurn(turn.id);
    back = left + 1;
  } catch (error) {
    unstable_rethrow(error);
    // The try still counts. It costs one turn today, never more.
    console.error("An AI turn was not given back.", describeError(error));
  }
  if (result.status === "busy") return { error: MESSAGES.busy, left: back };
  if (result.status === "too-long") return { error: MESSAGES.tooLong, left: back };
  return { error: MESSAGES.failed, left: back };
}
