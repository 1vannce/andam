import { expect, test, vi } from "vitest";
import { groqProvider } from "./groq";

const reply = (status: number, body: unknown) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
const answerOf = (content: unknown, finish_reason = "stop") => ({
  choices: [{ message: { content }, finish_reason }],
});

test("sends the prompt to Groq's chat API with the key and the model", async () => {
  const send = vi.fn().mockResolvedValue(reply(200, answerOf("  The plan  ")));
  const result = await groqProvider("key-1", "model-x", send).answer("Make this");

  expect(result).toEqual({ status: "ok", text: "The plan", cut: false });
  const [url, init] = send.mock.calls[0];
  expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
  expect(init.headers.Authorization).toBe("Bearer key-1");
  expect(JSON.parse(init.body)).toMatchObject({
    model: "model-x",
    messages: [{ role: "user", content: "Make this" }],
  });
});

test("asks for little thinking only from a reasoning model", async () => {
  const send = vi.fn().mockResolvedValue(reply(200, answerOf("ok")));
  await groqProvider("k", "openai/gpt-oss-120b", send).answer("p");
  await groqProvider("k", "llama-3.3-70b-versatile", send).answer("p");
  expect(JSON.parse(send.mock.calls[0][1].body).reasoning_effort).toBe("low");
  expect(JSON.parse(send.mock.calls[1][1].body)).not.toHaveProperty("reasoning_effort");
});

test("asks for more thinking when told to, and still only from a reasoning model", async () => {
  const send = vi.fn().mockImplementation(async () => reply(200, answerOf("ok")));
  await groqProvider("k", "openai/gpt-oss-120b", send).answer("p", "medium");
  await groqProvider("k", "llama-3.3-70b-versatile", send).answer("p", "medium");
  expect(JSON.parse(send.mock.calls[0][1].body).reasoning_effort).toBe("medium");
  expect(JSON.parse(send.mock.calls[1][1].body)).not.toHaveProperty("reasoning_effort");
});

test("says when the answer stopped before the end", async () => {
  const send = vi.fn().mockResolvedValue(reply(200, answerOf("Half", "length")));
  expect(await groqProvider("k", "m", send).answer("p")).toEqual({
    status: "ok",
    text: "Half",
    cut: true,
  });
});

test.each([
  ["a rate limit", reply(429, { error: { message: "slow down" } }), "busy"],
  ["too many tokens in a minute", reply(413, { error: {} }), "too-long"],
  ["a prompt over the model's length", reply(400, "context_length_exceeded"), "too-long"],
  ["another bad request", reply(400, "bad model"), "failed"],
  ["a server error", reply(500, "oops"), "failed"],
  ["an empty answer", reply(200, answerOf("  ")), "failed"],
  ["an answer that is not text", reply(200, answerOf(null)), "failed"],
  ["a body that is not JSON", reply(200, "<html>"), "failed"],
])("reads %s", async (_name, response, status) => {
  const send = vi.fn().mockResolvedValue(response);
  expect(await groqProvider("k", "m", send).answer("p")).toEqual({ status });
});

const limited = (message: string, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ error: { message } }), { status: 429, headers });

// The headers are in Groq's docs. The texts are not: they are how its API words them.
test.each([
  ["requests a minute", limited("Rate limit reached on requests per minute (RPM): Limit 10"), "busy"],
  [
    "tokens a minute",
    limited("Rate limit reached on tokens per minute (TPM): Limit 8000", {
      "retry-after": "12",
      "x-ratelimit-remaining-requests": "40",
      "x-ratelimit-remaining-tokens": "0",
    }),
    "busy",
  ],
  ["a short wait with no known text", limited("slow down", { "retry-after": "60" }), "busy"],
  ["requests a day", limited("Rate limit reached on requests per day (RPD): Limit 100"), "day-used-up"],
  [
    "tokens a day, even with a short wait",
    limited("Rate limit reached on tokens per day (TPD): Limit 200000", {
      "retry-after": "20",
      "x-ratelimit-remaining-requests": "40",
    }),
    "day-used-up",
  ],
  [
    "no requests left today, from the headers alone",
    limited("slow down", { "x-ratelimit-remaining-requests": "0" }),
    "day-used-up",
  ],
  ["a wait longer than a minute", limited("slow down", { "retry-after": "840" }), "day-used-up"],
])("tells which limit was reached: %s", async (_name, response, status) => {
  const send = vi.fn().mockResolvedValue(response);
  expect(await groqProvider("k", "m", send).answer("p")).toEqual({ status });
});

test("a lost connection is a failed try, never an error that reaches the page", async () => {
  const send = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
  expect(await groqProvider("k", "m", send).answer("p")).toEqual({ status: "failed" });
});
