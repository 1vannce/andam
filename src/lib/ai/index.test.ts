import { expect, test } from "vitest";
import { aiProvider, aiSettings, DEFAULT_DAILY_LIMIT, DEFAULT_DAILY_TOTAL } from ".";

const env = (values: Record<string, string>) => values as NodeJS.ProcessEnv;

test("AI help is off with no key, and the app works as before", () => {
  expect(aiSettings(env({})).enabled).toBe(false);
  expect(aiSettings(env({ GROQ_API_KEY: "  " })).enabled).toBe(false);
  expect(aiProvider(env({}))).toBeNull();
});

test("a key turns it on with the default daily limits, in Manila time", () => {
  expect(aiSettings(env({ GROQ_API_KEY: "k" }))).toEqual({
    enabled: true,
    limit: DEFAULT_DAILY_LIMIT,
    total: DEFAULT_DAILY_TOTAL,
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

test("a total of 0 for the whole app turns it off too", () => {
  const off = env({ GROQ_API_KEY: "k", AI_DAILY_TOTAL: "0" });
  expect(aiSettings(off)).toMatchObject({ enabled: false, total: 0 });
  expect(aiProvider(off)).toBeNull();
});

test.each([
  ["50", 50],
  ["1000", 1000],
  ["", DEFAULT_DAILY_TOTAL],
  ["  ", DEFAULT_DAILY_TOTAL],
  ["-1", DEFAULT_DAILY_TOTAL],
  ["2.5", DEFAULT_DAILY_TOTAL],
  ["many", DEFAULT_DAILY_TOTAL],
  ["5000", DEFAULT_DAILY_TOTAL],
])("a total of '%s' reads as %i, and leaves each person's limit alone", (value, total) => {
  const settings = aiSettings(env({ GROQ_API_KEY: "k", AI_DAILY_TOTAL: value }));
  expect(settings).toMatchObject({ enabled: true, total, limit: DEFAULT_DAILY_LIMIT });
});

test("ignores a time zone that does not exist", () => {
  expect(aiSettings(env({ AI_TIME_ZONE: "Mars/Base" })).timeZone).toBe("Asia/Manila");
  expect(aiSettings(env({ AI_TIME_ZONE: "UTC" })).timeZone).toBe("UTC");
});
