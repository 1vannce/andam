import "server-only";
import { unstable_rethrow } from "next/navigation";
import { releaseAiTurn, takeAiTurn } from "@/db";
import type { AiShare, TakenTurn } from "@/db/ai-turns";
import { describeError } from "@/db/describe-error";
import type { AiProvider } from "./provider";
import { todaysRules } from "./usage";

// What came of one try. `share` is what the user has left today, when it is known.
export type TurnResult =
  | { status: "ok"; text: string; cut: boolean; share: AiShare; turnId: string }
  | {
      // "used-up" is the user's own share, and "shared-used-up" the whole app's total.
      status: "used-up" | "shared-used-up" | "busy" | "too-long" | "failed";
      share?: AiShare;
    };

// Asks the AI once for the signed-in user, inside today's limits. The turn is taken before the
// AI is asked, so tries at the same moment cannot pass a limit together. A try
// that gets no answer gives it back.
export async function askWithTurn({
  settings,
  provider,
  prompt,
}: {
  settings: { limit: number; total: number; timeZone: string };
  provider: AiProvider;
  prompt: string;
}): Promise<TurnResult> {
  let turn: TakenTurn;
  try {
    turn = await takeAiTurn(todaysRules(settings));
  } catch (error) {
    unstable_rethrow(error);
    console.error("AI help could not take a turn.", describeError(error));
    return { status: "failed" };
  }
  if (turn.status !== "ok") return turn;
  const { share } = turn;

  const result = await provider.answer(prompt);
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
  return { status: result.status, share: back };
}
