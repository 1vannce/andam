import "server-only";
import { asc } from "drizzle-orm";
import type { Tx } from "@/db/as-user";
import { templates } from "@/db/schema";
import { savedLabels } from "./saved-details";
import { readSections } from "./template-sections";

// The saved details the user's templates ask for, in the order Home lists them.
export async function readSavedLabels(tx: Tx): Promise<string[]> {
  const rows = await tx.query.templates.findMany({
    columns: { kind: true, sections: true },
    orderBy: asc(templates.name),
  });
  return savedLabels(rows.map(({ kind, sections }) => readSections(kind, sections)));
}
