"use server";

import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { queryAsUser, releaseAiTurn } from "@/db";
import type { AiShare } from "@/db/ai-turns";
import { describeError } from "@/db/describe-error";
import { items, spaces, templates } from "@/db/schema";
import { aiProvider, aiSettings } from "@/lib/ai";
import { adultSchema, NOT_ADULT } from "@/lib/ai/adult";
import { askWithTurn } from "@/lib/ai/turn";
import { showChange } from "@/lib/change-as-user";
import { buildPrompt } from "@/lib/prompt";
import { daySchema, mergeDetails, readDetails } from "@/lib/saved-details";
import { requireUser } from "@/lib/session";
import { readSections } from "@/lib/template-sections";
import { readWork } from "@/lib/work";
import { MAKE_FROM, MAKE_KINDS, MAX_SOURCE } from "./make";

// `id` is the new saved work. `error` is a sentence to show, written as a "msg." line.
// `share` is what the user has left today, when a try gave no answer.
export type MakeResult = { id?: string; cut?: boolean; error?: string; share?: AiShare };

const MESSAGES = {
  off: "The built-in AI is off for now.",
  usedUp: "You have none left today. Try again tomorrow.",
  sharedUsedUp: "The free AI is used up for today. Try again tomorrow.",
  busy: "The free AI is busy right now. Try again in a minute.",
  tooLong: "This work is too long for the free AI. Use one of 12,000 characters or fewer.",
  failed: "The free AI did not answer this time. Try again.",
  gone: "This is no longer here. Reload the page.",
  noFormat: "This format is not in your formats yet.",
};

const inputSchema = z.object({
  adult: adultSchema,
  workId: z.uuid(MESSAGES.gone),
  kind: z.enum(MAKE_KINDS),
  // The day on the user's device, as saveWork keeps it.
  savedOn: daySchema,
});

// Makes flashcards or a quiz from one of the user's saved works, with their own
// format of that kind, and saves the answer as a new work in the same subject. Only
// the saved text goes to the AI, never its photos or files.
export async function makeFromWork(input: unknown): Promise<MakeResult> {
  const user = await requireUser();
  const settings = aiSettings();
  const provider = aiProvider();
  if (!provider) return { error: MESSAGES.off };

  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    const isAge = parsed.error.issues.some(({ path }) => path[0] === "adult");
    return { error: isAge ? NOT_ADULT : MESSAGES.gone };
  }
  const { workId, kind, savedOn } = parsed.data;

  let loaded;
  try {
    loaded = await queryAsUser(async (tx) => {
      const item = await tx.query.items.findFirst({
        columns: { title: true, spaceId: true, content: true },
        where: and(eq(items.id, workId), eq(items.kind, "work")),
      });
      return {
        item,
        template: await tx.query.templates.findFirst({
          columns: { name: true, kind: true, sections: true, rules: true },
          where: eq(templates.kind, kind),
        }),
        space: item?.spaceId
          ? await tx.query.spaces.findFirst({
              columns: { name: true, details: true },
              where: eq(spaces.id, item.spaceId),
            })
          : undefined,
        profile: await tx.query.profiles.findFirst({
          columns: { language: true, languageMix: true, details: true },
        }),
      };
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Making from saved work could not read it.", describeError(error));
    return { error: MESSAGES.failed };
  }
  const { item, template, space, profile } = loaded;
  if (!item) return { error: MESSAGES.gone };
  if (!template) return { error: MESSAGES.noFormat };
  const work = readWork(item.content);
  // Only notes, the user's own too, and a reviewer are made into flashcards or a quiz.
  if (!work.templateKind || !MAKE_FROM.includes(work.templateKind)) return { error: MESSAGES.gone };
  const source = work.text.trim();
  if (!source) return { error: MESSAGES.gone };
  if (source.length > MAX_SOURCE) return { error: MESSAGES.tooLong };

  const prompt = buildPrompt({
    template: {
      name: template.name,
      sections: readSections(template.kind, template.sections),
      rules: template.rules,
    },
    spaceName: space?.name,
    details: `Make it from my saved work "${item.title}" below. Use only what it says.\n\n${source}`,
    language: {
      language: profile?.language ?? "en",
      languageMix: profile?.languageMix ?? null,
    },
    filesAttached: false,
  });

  const result = await askWithTurn({ action: kind, settings, provider, prompt });
  if (result.status !== "ok") {
    return {
      ...(result.share && { share: result.share }),
      error: {
        "used-up": MESSAGES.usedUp,
        "shared-used-up": MESSAGES.sharedUsedUp,
        busy: MESSAGES.busy,
        "too-long": MESSAGES.tooLong,
        failed: MESSAGES.failed,
      }[result.status],
    };
  }

  const id = randomUUID();
  try {
    await queryAsUser((tx) =>
      tx.insert(items).values({
        id,
        ownerId: user.id,
        spaceId: item.spaceId,
        kind: "work",
        title: `${template.name}: ${item.title}`.slice(0, 200),
        content: {
          text: result.text,
          templateKind: kind,
          formatName: template.name,
          savedOn,
          details: mergeDetails(readDetails(profile?.details), readDetails(space?.details)),
        },
      }),
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Making from saved work could not save it.", describeError(error));
    // Nothing was saved, so the turn goes back.
    try {
      await releaseAiTurn(result.turnId);
    } catch (releaseError) {
      unstable_rethrow(releaseError);
      console.error("An AI turn was not given back.", describeError(releaseError));
    }
    return { error: "Not saved. Please try again." };
  }
  showChange();
  return { id, cut: result.cut };
}
