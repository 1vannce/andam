import type { ComponentProps } from "react";
import { aiSettings } from "@/lib/ai";
import { readAiShare } from "@/lib/ai/share";
import { requireUser } from "@/lib/session";
import { MakeFromWork } from "./make-from-work";

// The buttons with what the user has left today, which comes in after the page.
export async function MakeToday(work: Pick<ComponentProps<typeof MakeFromWork>, "workIds" | "length">) {
  const [user, share] = await Promise.all([requireUser(), readAiShare(aiSettings())]);
  return <MakeFromWork {...work} userId={user.id} today={share} />;
}
