import "server-only";
import { groqProvider } from "./groq";
import type { AiProvider } from "./provider";

export type { AiAnswer, AiProvider } from "./provider";

const DEFAULT_MODEL = "openai/gpt-oss-120b";
// Groq's free plan allows about 100 answers a day for the whole app.
export const DEFAULT_DAILY_LIMIT = 20;
const DEFAULT_TIME_ZONE = "Asia/Manila";

// The one server switch for built-in AI help. With no GROQ_API_KEY, or with
// AI_DAILY_LIMIT=0, it is off and the app works as before.
export function aiSettings(env: NodeJS.ProcessEnv = process.env) {
  const key = env.GROQ_API_KEY?.trim() ?? "";
  const limit = readLimit(env.AI_DAILY_LIMIT);
  return {
    enabled: key !== "" && limit > 0,
    limit,
    timeZone: readTimeZone(env.AI_TIME_ZONE),
  };
}

export function aiProvider(env: NodeJS.ProcessEnv = process.env): AiProvider | null {
  const key = env.GROQ_API_KEY?.trim();
  if (!key || !aiSettings(env).enabled) return null;
  return groqProvider(key, env.AI_MODEL?.trim() || DEFAULT_MODEL);
}

function readLimit(value: string | undefined): number {
  if (value === undefined || value.trim() === "") return DEFAULT_DAILY_LIMIT;
  const limit = Number(value);
  return Number.isInteger(limit) && limit >= 0 && limit <= 1000 ? limit : DEFAULT_DAILY_LIMIT;
}

function readTimeZone(value: string | undefined): string {
  const zone = value?.trim() || DEFAULT_TIME_ZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}
