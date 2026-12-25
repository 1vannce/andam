import "server-only";
import { unstable_rethrow } from "next/navigation";
import { releaseAiTurn, takeAiTurn } from "@/db";
import type { AiShare, TakenTurn } from "@/db/ai-turns";
import type { AiAction } from "@/db/schema";
import { describeError } from "@/db/describe-error";
import type { AiProvider, AiThinking } from "./provider";
import { todaysRules } from "./usage";

// What came of one try. `share` is what the user has left today, when it is known.
export type TurnResult =
  | { status: "ok"; text: string; cut: boolean; share: AiShare; turnId: string }
  | {
      // "used-up" is the user's own share, and "shared-used-up" the whole app's total
      // or the AI service's own limit of a day.
      status: "used-up" | "shared-used-up" | "busy" | "too-long" | "failed";
      share?: AiShare;
    };

// Asks the AI once for the signed-in user, inside today's limits. The turn is taken before the
// AI is asked, so tries at the same moment cannot pass a limit together. A try
// that gets no answer gives it back.
export async function askWithTurn({
  action,
  settings,
  provider,
  prompt,
  thinking,
}: {
  // What the answer is for, kept with the turn to see which use of the AI people want.
  action: AiAction;
  settings: { limit: number; total: number; timeZone: string };
  provider: AiProvider;
  prompt: string;
  // Left out, the AI thinks little.
  thinking?: AiThinking;
}): Promise<TurnResult> {
  let turn: TakenTurn;
  try {
    turn = await takeAiTurn(action, todaysRules(settings));
  } catch (error) {
    unstable_rethrow(error);
    console.error("AI help could not take a turn.", describeError(error));
    return { status: "failed" };
  }
  if (turn.status !== "ok") return turn;
  const { share } = turn;

  const result = await provider.answer(prompt, thinking);
  if (result.status === "ok") {
    return { status: "ok", text: result.text, cut: result.cut, share, turnId: turn.id };
  }

  let back = share;
  try {
    await releaseAiTurn(turn.id);
    back = { ...share, left: share.left + 1, sharedUsedUp: false };
  } catch (error) {
    unstable_rethrow(error);
    // The try still counts. It costs one turn today, never more.
    console.error("An AI turn was not given back.", describeError(error));
  }
  // The service has nothing left today, whatever the app's own count says. Everyone shares it,
  // so the page says what it says when the app's total is used up. The next load counts again.
  if (result.status === "day-used-up") {
    return { status: "shared-used-up", share: { ...back, left: 0, sharedUsedUp: true } };
  }
  return { status: result.status, share: back };
}
