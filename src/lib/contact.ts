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
  return readContact(process.env.CONTACT_EMAIL);
}
