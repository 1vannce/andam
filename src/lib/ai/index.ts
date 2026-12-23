import "server-only";
import { groqProvider } from "./groq";
import type { AiProvider } from "./provider";

export type { AiAnswer, AiProvider } from "./provider";

const DEFAULT_MODEL = "openai/gpt-oss-120b";
export const DEFAULT_DAILY_LIMIT = 20;
// For the whole app. Groq's free plan allows about 200,000 tokens a day, and a full answer
// takes about 3,500, so about 57 fit. Both are estimates.
export const DEFAULT_DAILY_TOTAL = 50;
const DEFAULT_TIME_ZONE = "Asia/Manila";

// The one server switch for the built-in AI. With no GROQ_API_KEY, or with
// AI_DAILY_LIMIT=0 or AI_DAILY_TOTAL=0, it is off and the app works as before.
export function aiSettings(env: NodeJS.ProcessEnv = process.env) {
  const key = env.GROQ_API_KEY?.trim() ?? "";
  const limit = readLimit(env.AI_DAILY_LIMIT, DEFAULT_DAILY_LIMIT);
  const total = readLimit(env.AI_DAILY_TOTAL, DEFAULT_DAILY_TOTAL);
  return {
    enabled: key !== "" && limit > 0 && total > 0,
    limit,
    total,
    timeZone: readTimeZone(env.AI_TIME_ZONE),
  };
}

export function aiProvider(env: NodeJS.ProcessEnv = process.env): AiProvider | null {
  const key = env.GROQ_API_KEY?.trim();
  if (!key || !aiSettings(env).enabled) return null;
  return groqProvider(key, env.AI_MODEL?.trim() || DEFAULT_MODEL);
}

// A whole number from 0 to 1000. Anything else, such as a typing mistake, is the default.
function readLimit(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const limit = Number(value);
  return Number.isInteger(limit) && limit >= 0 && limit <= 1000 ? limit : fallback;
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
