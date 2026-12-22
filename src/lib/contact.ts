import "server-only";
import { io } from "next/cache";
import { z } from "zod";

// Where a person writes to the maker of Andam. It is a setting, never in the code, since
// the repo is public. Null when it is not set or is not an email address.
export const readContact = (value: string | undefined): string | null =>
  z.email().safeParse(value?.trim()).data ?? null;

// Read when the page is asked for, not when the app is built, so it is always the
// address that is set where the app runs. Call it inside a Suspense.
export async function contactEmail(): Promise<string | null> {
  await io();
  const value = process.env.CONTACT_EMAIL;
  const email = readContact(value);
  // Never with the value, which could be a private address.
  if (!email && value?.trim()) console.warn("CONTACT_EMAIL is not one email address, so it is not shown.");
  return email;
}
