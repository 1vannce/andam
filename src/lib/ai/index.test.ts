import { expect, test } from "vitest";
import { aiProvider, aiSettings, DEFAULT_DAILY_LIMIT } from ".";

const env = (values: Record<string, string>) => values as NodeJS.ProcessEnv;

test("AI help is off with no key, and the app works as before", () => {
  expect(aiSettings(env({})).enabled).toBe(false);
  expect(aiSettings(env({ GROQ_API_KEY: "  " })).enabled).toBe(false);
  expect(aiProvider(env({}))).toBeNull();
});

test("a key turns it on with the default daily limit, in Manila time", () => {
  expect(aiSettings(env({ GROQ_API_KEY: "k" }))).toEqual({
    enabled: true,
    limit: DEFAULT_DAILY_LIMIT,
    timeZone: "Asia/Manila",
  });
  expect(aiProvider(env({ GROQ_API_KEY: "k" }))?.name).toBe("Groq");
});

test("a limit of 0 is the switch that turns it off", () => {
  const settings = aiSettings(env({ GROQ_API_KEY: "k", AI_DAILY_LIMIT: "0" }));
  expect(settings).toMatchObject({ enabled: false, limit: 0 });
  expect(aiProvider(env({ GROQ_API_KEY: "k", AI_DAILY_LIMIT: "0" }))).toBeNull();
});

test.each(["5", "100"])("takes a daily limit of %s", (value) => {
  expect(aiSettings(env({ GROQ_API_KEY: "k", AI_DAILY_LIMIT: value })).limit).toBe(
    Number(value),
  );
});

test.each(["-1", "2.5", "many", "5000"])("ignores a daily limit of %s", (value) => {
  expect(aiSettings(env({ GROQ_API_KEY: "k", AI_DAILY_LIMIT: value })).limit).toBe(
    DEFAULT_DAILY_LIMIT,
  );
});

test("ignores a time zone that does not exist", () => {
  expect(aiSettings(env({ AI_TIME_ZONE: "Mars/Base" })).timeZone).toBe("Asia/Manila");
  expect(aiSettings(env({ AI_TIME_ZONE: "UTC" })).timeZone).toBe("UTC");
});
