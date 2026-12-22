import { afterEach, expect, test, vi } from "vitest";
import { contactEmail, readContact } from "./contact";

vi.mock("next/cache", () => ({ io: async () => {} }));
afterEach(() => vi.unstubAllEnvs());

test("reads the address, without the spaces around it", () => {
  expect(readContact(" help@example.com ")).toBe("help@example.com");
});

test.each([undefined, "", "  ", "help", "help@example.com, more@example.com", "a@example.com?bcc=b@example.com"])(
  "%j is no address",
  (value) => {
    expect(readContact(value)).toBeNull();
  },
);

test("follows the setting at the time it is asked", async () => {
  vi.stubEnv("CONTACT_EMAIL", "one@example.com");
  expect(await contactEmail()).toBe("one@example.com");
  vi.stubEnv("CONTACT_EMAIL", "");
  expect(await contactEmail()).toBeNull();
});
