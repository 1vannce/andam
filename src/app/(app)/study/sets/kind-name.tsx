import { Say } from "@/components/say";
import { NOTE_KIND } from "@/lib/work-limits";
import type { StudyItem } from "../list-study";

// What a thing to study from is, in a word or two.
export function KindName({ isFile, driveId, kind, format }: Pick<StudyItem, "isFile" | "driveId" | "kind" | "format">) {
  if (isFile) return <Say k={driveId ? "study.driveFile" : "study.file"} />;
  if (kind === "quiz") return <Say k="study.quiz" />;
  if (kind === "flashcards") return <Say k="study.flashcardSets" />;
  if (kind === NOTE_KIND) return <Say k="note.text" />;
  return format;
}
