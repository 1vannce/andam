import { asc } from "drizzle-orm";
import type { Tx } from "@/db/as-user";
import { templates } from "@/db/schema";

// The user's formats by name, for Home's picker and the Formats page.
export const listTemplates = (tx: Tx) =>
  tx.query.templates.findMany({
    columns: { id: true, name: true, kind: true, sections: true },
    orderBy: asc(templates.name),
  });
