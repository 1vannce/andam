import "server-only";
import type { ReactNode } from "react";
import { Text } from "@/components/document-view";
import { readLine } from "@/lib/document";
import { drawFormulas } from "@/lib/draw-formulas";

// Lines of saved text, such as card sides and quiz items, drawn on the server as the
// paper below draws them: formulas as pictures, the rest as typed. Nothing is changed.
export function drawLines(texts: string[]): ReactNode[] {
  const lines = texts.map(readLine);
  const formulas = drawFormulas([{ type: "paragraph", runs: lines.flat() }]);
  return lines.map((runs, i) => <Text key={i} runs={runs} formulas={formulas} />);
}
