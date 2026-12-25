// What the app asks of any AI service. Only the files in src/lib/ai/ talk to one, so
// another service, such as OpenRouter or the Claude API, can take Groq's place.
export type AiAnswer =
  // `cut` is true when the service stopped before the end of the answer.
  | { status: "ok"; text: string; cut: boolean }
  // The service's own limits, shared by every user of the app: the one of a minute, and the
  // one of a day.
  | { status: "busy" }
  | { status: "day-used-up" }
  | { status: "too-long" }
  | { status: "failed" };

// How much a reasoning model thinks before it answers. Thinking uses up the same tokens as
// the answer. A service or a model without it ignores this.
export type AiThinking = "low" | "medium";

export type AiProvider = {
  name: string;
  answer: (prompt: string, thinking?: AiThinking) => Promise<AiAnswer>;
};
