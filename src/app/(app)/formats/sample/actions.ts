"use server";

import { z } from "zod";
import type { AiShare } from "@/db/ai-turns";
import { aiProvider, aiSettings } from "@/lib/ai";
import { adultSchema } from "@/lib/ai/adult";
import { askWithTurn } from "@/lib/ai/turn";
import { samplePrompt } from "@/lib/sample-format";
import { requireUser } from "@/lib/session";
import { MAX_SAMPLE } from "../limits";

export type SampleResult = { answer?: string; cut?: boolean; share?: AiShare; error?: string };

const inputSchema = z.object({
  adult: adultSchema,
  sample: z
    .string()
    .trim()
    .min(1, "Paste text or pick a file first.")
    .max(MAX_SAMPLE, "Use 10,000 characters or fewer here, or copy the prompt."),
});

// Asks the built-in AI for the format in a teacher's instructions or sample. Only the text
// the user checked on the page is sent, never the file. Nothing is saved: the answer goes
// back to the page.
export async function formatFromSample(input: { adult: boolean; sample: string }): Promise<SampleResult> {
  await requireUser();
  const settings = aiSettings();
  const provider = aiProvider();
  if (!provider) {
    return { error: "The built-in AI is off for now. Use your own AI chat instead." };
  }
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const result = await askWithTurn({
    action: "format",
    settings,
    provider,
    prompt: samplePrompt(parsed.data.sample),
    // With little thinking, live answers passed over directions, such as which parts are hers.
    thinking: "medium",
  });
  if (result.status === "ok") return { answer: result.text, cut: result.cut, share: result.share };
  if (result.status === "shared-used-up") return { share: result.share };
  const error = {
    "used-up": "You have none left today. Use your own AI chat instead, or try again tomorrow.",
    busy: "The free AI is busy right now. Try again in a minute, or use your own AI chat.",
    "too-long": "Use 10,000 characters or fewer here, or copy the prompt.",
    failed: "The free AI did not answer this time. Try again, or use your own AI chat.",
  }[result.status];
  return result.share ? { error, share: result.share } : { error };
}
