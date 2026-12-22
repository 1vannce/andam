"use server";

import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { deleteOwnAccount } from "@/db";
import { describeError } from "@/db/describe-error";
import type { ChangeResult } from "@/lib/change-as-user";
import { LANGUAGE_COOKIE, TOUCHES_COOKIE } from "@/lib/language";
import { LOOK_COOKIE } from "@/lib/look";
import { createSessionClient, requireUser } from "@/lib/session";
import { removeEveryFile } from "@/lib/uploads";
import { DELETE_WORD } from "./word";

const inputSchema = z.object({
  word: z.string().refine((word) => word.trim().toUpperCase() === DELETE_WORD),
});

// Files first, then the account with all its rows. When a file cannot be deleted, the
// account stays, so the user can try again. The caller then clears the device.
export async function deleteAccount(input: { word: string }): Promise<ChangeResult> {
  await requireUser();
  if (!inputSchema.safeParse(input).success) {
    return { error: "Type the word DELETE to confirm." };
  }
  try {
    await deleteOwnAccount(removeEveryFile);
  } catch (error) {
    unstable_rethrow(error);
    console.error("An account was not deleted.", describeError(error));
    return { error: "Your account was not deleted. Some files may be gone. Please try again." };
  }

  // The account is gone. Nothing below may turn that into an error.
  try {
    // "local" clears the session cookies first. The server no longer knows the session.
    await (await createSessionClient()).auth.signOut({ scope: "local" });
    const store = await cookies();
    for (const name of [LOOK_COOKIE, LANGUAGE_COOKIE, TOUCHES_COOKIE]) store.delete(name);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Cookies were not cleared after an account was deleted.");
  }
  return {};
}
