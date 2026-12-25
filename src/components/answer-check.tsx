import { Say } from "@/components/say";
import type { AnswerCheck as Found } from "@/lib/check-answer";

// The most blanks to name. The rest are counted.
const MAX_BLANKS = 5;

export const countFound = ({ missing, empty, order, blanks }: Found) =>
  missing.length + empty.length + (order.length > 0 ? 1 : 0) + blanks.length;

// What the check found in an answer. It never says that all is good: it can miss things.
export function AnswerCheck({ found }: { found: Found }) {
  const { missing, empty, order, blanks } = found;
  const named = [...new Set(blanks.filter(Boolean))].slice(0, MAX_BLANKS);
  return (
    <div className="space-y-2 wrap-anywhere">
      {countFound(found) > 0 && (
        <ul className="list-disc space-y-1 pl-6">
          {missing.length > 0 && (
            <li>
              <Say k="checkAnswer.missing" args={[missing.join(", ")]} />
            </li>
          )}
          {empty.length > 0 && (
            <li>
              <Say k="checkAnswer.empty" args={[empty.join(", ")]} />
            </li>
          )}
          {order.length > 0 && (
            <li>
              <Say k="checkAnswer.order" args={[order.join(", ")]} />
            </li>
          )}
          {blanks.length > 0 && (
            <li>
              <Say k="checkAnswer.blanks" args={[blanks.length, named.join(", ")]} />
            </li>
          )}
        </ul>
      )}
      <p className="text-sm text-muted-foreground">
        <Say k={countFound(found) > 0 ? "checkAnswer.canMiss" : found.noNeeded ? "checkAnswer.noNeeded" : "checkAnswer.none"} />
      </p>
    </div>
  );
}
