"use server";

import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { queryAsUser, releaseAiTurn } from "@/db";
import type { AiShare } from "@/db/ai-turns";
import { describeError } from "@/db/describe-error";
import { items, spaces, studySetItems, studySets, templates } from "@/db/schema";
import { aiProvider, aiSettings } from "@/lib/ai";
import { adultSchema, NOT_ADULT } from "@/lib/ai/adult";
import { askWithTurn } from "@/lib/ai/turn";
import { showChange } from "@/lib/change-as-user";
import { buildPrompt } from "@/lib/prompt";
import { daySchema, mergeDetails, readDetails } from "@/lib/saved-details";
import { requireUser } from "@/lib/session";
import { readSections } from "@/lib/template-sections";
import { MAX_IN_SET, readWork } from "@/lib/work";
import { MAKE_FROM, MAKE_KINDS, MAX_SOURCE, sourceLength } from "./make";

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
  setFull: "A study set holds 40 things at most. Make another one.",
  notInSet: "It is saved, but not in the study set, which is full or gone.",
  noFormat: "This format is not in your formats yet.",
};

// The count in the Flashcards format, as it is now and as older copies in an account have it. For
// a short text the AI writes that many cards by asking the same facts again in other words. A
// rule the user changed is not here, so it stays.
const CARD_COUNTS = [
  "Write 20 cards, or the number the user asks for.",
  "Write 20 cards, or the number the user asks for. With a module, slides or notes, that is the most: write one card for each fact or term in them, and never the same thing twice.",
];
// In place of that count, so the answer for a long text is not cut off.
const MOST_CARDS =
  "If my saved text has more than 40 facts and terms, write cards for only the 40 most important, from all parts of it.";
const CARD_LIMITS = [
  "Write one card for each fact or term in my saved text, then stop, even if that makes only a few. A number of cards named in the format or the rules is the most to write, not a number to reach.",
  "Never ask about the same fact twice, not in other words and not the other way around.",
  "Every front and back comes from my saved text. Add no fact, term or example that is not in it.",
];

function cardRules(rules: string[]): string[] {
  const kept = rules.filter((rule) => !CARD_COUNTS.includes(rule));
  return [...kept, ...CARD_LIMITS, ...(kept.length < rules.length ? [MOST_CARDS] : [])];
}

const inputSchema = z.object({
  adult: adultSchema,
  // Several only from a study set.
  workIds: z.array(z.uuid()).min(1).max(MAX_IN_SET),
  setId: z.uuid().optional(),
  kind: z.enum(MAKE_KINDS),
  // The day on the user's device, as saveWork keeps it.
  savedOn: daySchema,
});

// Makes flashcards or a quiz from the user's saved works, one or several of a study set, with their own
// format of that kind, and saves the answer as a new work in the same subject, and in the set. Only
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
  const { workIds, setId, kind, savedOn } = parsed.data;

  let loaded;
  try {
    loaded = await queryAsUser(async (tx) => {
      const rows = await tx.query.items.findMany({
        columns: { id: true, title: true, spaceId: true, content: true },
        where: and(inArray(items.id, workIds), eq(items.kind, "work")),
      });
      const set = setId
        ? await tx.query.studySets.findFirst({
            columns: { title: true, spaceId: true },
            where: eq(studySets.id, setId),
          })
        : undefined;
      // In the order they were asked for.
      const works = workIds.flatMap((id) => rows.find((row) => row.id === id) ?? []);
      const [first] = works;
      // The set's subject, or else the one that all of them share.
      const spaceId =
        set?.spaceId ??
        (works.every((work) => work.spaceId === first?.spaceId) ? first?.spaceId : null);
      return {
        works,
        set,
        inSet: setId ? await tx.$count(studySetItems, eq(studySetItems.setId, setId)) : 0,
        template: await tx.query.templates.findFirst({
          columns: { name: true, kind: true, sections: true, rules: true },
          where: eq(templates.kind, kind),
        }),
        space: spaceId
          ? await tx.query.spaces.findFirst({
              columns: { id: true, name: true, details: true },
              where: eq(spaces.id, spaceId),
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
  const { works, set, inSet, template, space, profile } = loaded;
  if (works.length < workIds.length || (setId && !set)) return { error: MESSAGES.gone };
  if (inSet >= MAX_IN_SET) return { error: MESSAGES.setFull };
  if (!template) return { error: MESSAGES.noFormat };
  const read = works.map(({ title, content }) => ({ title, ...readWork(content) }));
  // Only notes, the user's own too, and a reviewer are made into flashcards or a quiz.
  if (read.some(({ templateKind }) => !templateKind || !MAKE_FROM.includes(templateKind))) {
    return { error: MESSAGES.gone };
  }
  const sources = read
    .map(({ title, text }) => ({ title, text: text.trim() }))
    .filter(({ text }) => text);
  if (sources.length === 0) return { error: MESSAGES.gone };
  const lengths = sources.map(({ title, text }) => ({ title, length: text.length }));
  if (sourceLength(lengths) > MAX_SOURCE) return { error: MESSAGES.tooLong };
  const [only] = sources;
  const details =
    sources.length === 1
      ? `Make it from my saved work "${only.title}" below. Use only what it says.\n\n${only.text}`
      : `Make one from all ${sources.length} of my saved works below. Use only what they say.\n\n${sources
          .map(({ title, text }) => `--- ${title} ---\n${text}`)
          .join("\n\n")}`;

  const prompt = buildPrompt({
    template: {
      name: template.name,
      sections: readSections(template.kind, template.sections),
      rules: kind === "flashcards" ? cardRules(template.rules) : template.rules,
    },
    spaceName: space?.name,
    details,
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
  let isAdded = true as boolean;
  try {
    await queryAsUser(async (tx) => {
      await tx.insert(items).values({
        id,
        ownerId: user.id,
        spaceId: space?.id ?? null,
        kind: "work",
        title: `${template.name}: ${set?.title ?? only.title}`.slice(0, 200),
        content: {
          text: result.text,
          templateKind: kind,
          formatName: template.name,
          savedOn,
          details: mergeDetails(readDetails(profile?.details), readDetails(space?.details)),
        },
      });
      if (setId) {
        // The set can be full or gone since the AI was asked. Locked, as in `addToSet`.
        const [open] = await tx
          .update(studySets)
          .set({ updatedAt: new Date() })
          .where(eq(studySets.id, setId))
          .returning({ id: studySets.id });
        const inside = await tx.$count(studySetItems, eq(studySetItems.setId, setId));
        isAdded = open !== undefined && inside < MAX_IN_SET;
        if (isAdded) {
          const next = sql<number>`(select coalesce(max(position), -1) + 1 from study_set_items where set_id = ${setId})`;
          await tx
            .insert(studySetItems)
            .values({ ownerId: user.id, setId, itemId: id, position: next });
        }
      }
    });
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
  return { id, cut: result.cut, ...(!isAdded && { error: MESSAGES.notInSet }) };
}
