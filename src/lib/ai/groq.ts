import "server-only";
import type { AiAnswer, AiProvider } from "./provider";

const URL = "https://api.groq.com/openai/v1/chat/completions";
// The free plan allows about 8,000 tokens a minute, prompt and answer together.
const MAX_ANSWER_TOKENS = 4000;
const TIMEOUT_MS = 55_000;

// Groq's OpenAI-style chat API. The key stays on the server and is never logged.
export function groqProvider(
  key: string,
  model: string,
  send: typeof fetch = fetch,
): AiProvider {
  return {
    name: "Groq",
    async answer(prompt, thinking = "low") {
      let response: Response;
      try {
        response = await send(URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages: [{ role: "user", content: prompt }],
            max_completion_tokens: MAX_ANSWER_TOKENS,
            // Less thinking leaves more of the minute's tokens for the answer. Only
            // reasoning models take it; others refuse the request.
            ...(model.startsWith("openai/gpt-oss") && { reasoning_effort: thinking }),
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch {
        return { status: "failed" };
      }
      return readResponse(response);
    },
  };
}

// Which limit a 429 is about. https://console.groq.com/docs/rate-limits says that the
// "requests" headers are always about a day and the "tokens" ones about a minute, and that
// retry-after is in seconds. It has no header for the tokens of a day, and does not say what
// the error text looks like. In practice the text names the limit, as in "tokens per day (TPD)",
// so it is read too. The text holds the organization's ID: never log or show it.
async function readLimit(response: Response): Promise<AiAnswer> {
  const text = await response.text().catch(() => "");
  const { headers } = response;
  const isDay =
    /\bper day\b|\b[RT]PD\b/i.test(text) ||
    headers.get("x-ratelimit-remaining-requests")?.trim() === "0" ||
    // A limit of a minute never asks for a longer wait than that.
    (!/\bper minute\b|\b[RT]PM\b/i.test(text) && Number(headers.get("retry-after")) > 60);
  return { status: isDay ? "day-used-up" : "busy" };
}

async function readResponse(response: Response): Promise<AiAnswer> {
  // 413 is Groq's answer to a request over the tokens a minute allows.
  if (response.status === 413) return { status: "too-long" };
  if (response.status === 429) return readLimit(response);
  if (!response.ok) {
    // A prompt longer than the model can read.
    if (response.status === 400 && /context|too long|too large/i.test(await response.text())) {
      return { status: "too-long" };
    }
    return { status: "failed" };
  }
  try {
    const body = (await response.json()) as {
      choices?: { message?: { content?: unknown }; finish_reason?: unknown }[];
    };
    const choice = body.choices?.[0];
    const text = choice?.message?.content;
    if (typeof text !== "string" || !text.trim()) return { status: "failed" };
    return { status: "ok", text: text.trim(), cut: choice?.finish_reason === "length" };
  } catch {
    return { status: "failed" };
  }
}
