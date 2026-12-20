// What the app asks of any AI service. Only the files in src/lib/ai/ talk to one, so
// another service, such as OpenRouter or the Claude API, can take Groq's place.
export type AiAnswer =
  // `cut` is true when the service stopped before the end of the answer.
  | { status: "ok"; text: string; cut: boolean }
  // The service's own rate limit, shared by every user of the app.
  | { status: "busy" }
  | { status: "too-long" }
  | { status: "failed" };

export type AiProvider = {
  name: string;
  answer: (prompt: string) => Promise<AiAnswer>;
};
