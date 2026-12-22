import "server-only";
import { unstable_rethrow } from "next/navigation";
import { aiShare } from "@/db";
import { describeError } from "@/db/describe-error";
import type { aiSettings } from "./index";
import { todaysRules } from "./usage";

// What the user has left today, for a page that offers AI help. Null, which hides it, when
// the count fails: Copy prompt must work without it.
export async function readAiShare(ai: ReturnType<typeof aiSettings>) {
  try {
    return await aiShare(todaysRules(ai));
  } catch (error) {
    unstable_rethrow(error);
    console.error("AI help could not count today's turns.", describeError(error));
    return null;
  }
}
