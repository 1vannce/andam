"use server";

import { z } from "zod";
import type { AiShare } from "@/db/ai-turns";
import { aiProvider, aiSettings } from "@/lib/ai";
import { askWithTurn } from "@/lib/ai/turn";
import { samplePrompt } from "@/lib/sample-format";
import { requireUser } from "@/lib/session";
import { MAX_SAMPLE } from "../limits";

export type SampleResult = { answer?: string; share?: AiShare; error?: string };

const inputSchema = z.object({
  sample: z
    .string()
    .trim()
    .min(1, "Paste text or pick a file first.")
    .max(MAX_SAMPLE, "Use 10,000 characters or fewer for AI help, or copy the prompt."),
});

// Asks the built-in AI for the format in a teacher's instructions or sample. Only the text
// the user checked on the page is sent, never the file. Nothing is saved: the answer goes
// back to the page.
export async function formatFromSample(input: { sample: string }): Promise<SampleResult> {
  await requireUser();
  const settings = aiSettings();
  const provider = aiProvider();
  if (!provider) {
    return { error: "AI help is off for now. Copy the prompt and paste it in your AI chat." };
  }
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const result = await askWithTurn({
    settings,
    provider,
    prompt: samplePrompt(parsed.data.sample),
  });
  if (result.status === "ok") return { answer: result.text, share: result.share };
  if (result.status === "shared-used-up") return { share: result.share };
  const error = {
    "used-up": "You used all of today's AI help. Copy the prompt and paste it in your AI chat.",
    busy: "The free AI is busy right now. Try again in a minute, or copy the prompt.",
    "too-long": "Use 10,000 characters or fewer for AI help, or copy the prompt.",
    failed: "AI help did not work this time. Try again, or copy the prompt.",
  }[result.status];
  return result.share ? { error, share: result.share } : { error };
}
