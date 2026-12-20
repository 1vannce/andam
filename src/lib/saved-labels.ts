import "server-only";
import { asc } from "drizzle-orm";
import type { Tx } from "@/db/as-user";
import { templates } from "@/db/schema";
import { formatsByLabel, savedLabels } from "./saved-details";
import { readSections } from "./template-sections";

// The saved details the user's templates ask for, in the order Home lists them, and the
// names of the templates that use each one.
export async function readSavedLabels(tx: Tx) {
  const rows = await tx.query.templates.findMany({
    columns: { name: true, kind: true, sections: true },
    orderBy: asc(templates.name),
  });
  const formats = rows.map(({ name, kind, sections }) => ({
    name,
    sections: readSections(kind, sections),
  }));
  return {
    labels: savedLabels(formats.map(({ sections }) => sections)),
    usedIn: formatsByLabel(formats),
  };
}
