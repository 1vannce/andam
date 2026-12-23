import { Say } from "@/components/say";
import { aiSettings } from "@/lib/ai";
import { readAiShare } from "@/lib/ai/share";

// What the user has left today, by the buttons of ./make-from-work.tsx. It comes in after
// them, and is left out when the count fails.
export async function MakeLeft() {
  const share = await readAiShare(aiSettings());
  if (!share) return null;
  return share.sharedUsedUp ? (
    <Say k="msg.aiSharedUsedUpShort" />
  ) : (
    <Say k="fill.aiLeft" args={[share.left, share.limit]} />
  );
}
