import "server-only";
import { unstable_rethrow } from "next/navigation";
import { queryAsUser, releaseAiTurn } from "@/db";
import { describeError } from "@/db/describe-error";
import type { AiProvider } from "./provider";
import { reserveTurn, startOfDay } from "./usage";

// What came of one try. `left` is what remains of today's limit, when it is known.
export type TurnResult =
  | { status: "ok"; text: string; cut: boolean; left: number; turnId: string }
  | { status: "used-up" | "busy" | "too-long" | "failed"; left?: number };

// Asks the AI once for this user, inside today's limit. The turn is taken before the
// AI is asked, so tries at the same moment cannot pass the limit together. A try
// that gets no answer gives it back.
export async function askWithTurn({
  userId,
  settings,
  provider,
  prompt,
}: {
  userId: string;
  settings: { limit: number; timeZone: string };
  provider: AiProvider;
  prompt: string;
}): Promise<TurnResult> {
  let turn;
  try {
    turn = await queryAsUser((tx) =>
      reserveTurn(tx, userId, startOfDay(settings.timeZone), settings.limit),
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("AI help could not take a turn.", describeError(error));
    return { status: "failed" };
  }
  if (!turn) return { status: "used-up", left: 0 };
  const left = settings.limit - turn.used;

  const result = await provider.answer(prompt);
  if (result.status === "ok") {
    return { status: "ok", text: result.text, cut: result.cut, left, turnId: turn.id };
  }

  let back = left;
  try {
    await releaseAiTurn(turn.id);
    back = left + 1;
  } catch (error) {
    unstable_rethrow(error);
    // The try still counts. It costs one turn today, never more.
    console.error("An AI turn was not given back.", describeError(error));
  }
  return { status: result.status, left: back };
}
