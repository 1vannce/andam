"use server";

import { eq } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { queryAsUser } from "@/db";
import type { AiShare } from "@/db/ai-turns";
import { describeError } from "@/db/describe-error";
import { spaces, templates } from "@/db/schema";
import { aiProvider, aiSettings } from "@/lib/ai";
import { adultSchema } from "@/lib/ai/adult";
import { whyNoDraft } from "@/lib/ai/draft";
import { askWithTurn } from "@/lib/ai/turn";
import { buildPrompt } from "@/lib/prompt";
import { requireUser } from "@/lib/session";
import { readSections } from "@/lib/template-sections";

// The task can be longer in the user's own AI chat. Groq's free plan reads about 8,000 tokens
// a minute, prompt and answer together.
const MAX_TASK = 12_000;

const inputSchema = z.object({
  adult: adultSchema,
  templateId: z.uuid("This is no longer here. Reload the page."),
  spaceId: z.uuid("This is no longer here. Reload the page.").nullable(),
  details: z
    .string()
    .trim()
    .min(1, "Type what the task is.")
    .max(MAX_TASK, "Use 12,000 characters or fewer for a draft here."),
});

// `answer` is the AI's text, for the user to check and save. `share` is what they have
// left today. `error` is a sentence to show, written as a "msg." line. There is none when
// the free AI is used up for today: the page then says so for as long as `share` does.
export type AiHelpResult = {
  answer?: string;
  cut?: boolean;
  share?: AiShare;
  error?: string;
};

const MESSAGES = {
  off: "The built-in AI is off for now. Use your own AI chat instead.",
  usedUp: "You have none left today. Use your own AI chat instead, or try again tomorrow.",
  busy: "The free AI is busy right now. Try again in a minute, or use your own AI chat.",
  tooLong: "This task is too long for a draft here. Make it shorter, or use your own AI chat.",
  failed: "The free AI did not answer this time. Try again, or use your own AI chat.",
  gone: "This is no longer here. Reload the page.",
};

// Builds the same kind of prompt as the fill page on the server, from the user's own format,
// subject and settings, and sends it to the AI as text only. Nothing from the
// browser goes to the AI but the typed task.
export async function writeWithAi(input: unknown): Promise<AiHelpResult> {
  await requireUser();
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
    console.error("A draft could not read the format.", describeError(error));
    return { error: MESSAGES.failed };
  }
  const { template, space, profile } = loaded;
  if (!template || (spaceId && !space)) return { error: MESSAGES.gone };

  const { name, rules } = template;
  const sections = readSections(template.kind, template.sections);
  const noDraft = whyNoDraft({ sections, rules });
  if (noDraft) return { error: noDraft };

  const prompt = buildPrompt({
    template: { name, sections, rules },
    spaceName: space?.name,
    details,
    language: {
      language: profile?.language ?? "en",
      languageMix: profile?.languageMix ?? null,
    },
    filesAttached: false,
  });

  const result = await askWithTurn({ action: "draft", settings, provider, prompt });
  if (result.status === "ok") return { answer: result.text, cut: result.cut, share: result.share };
  if (result.status === "shared-used-up") return { share: result.share };
  const error = {
    "used-up": MESSAGES.usedUp,
    busy: MESSAGES.busy,
    "too-long": MESSAGES.tooLong,
    failed: MESSAGES.failed,
  }[result.status];
  return result.share ? { error, share: result.share } : { error };
}
