import "server-only";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { queryAsUser } from "@/db";
import type { Tx } from "@/db/as-user";
import { describeError } from "@/db/describe-error";
import { requireUser } from "./session";

// After a save, every page shows it. `refresh` would redraw only this page: a page
// kept in the browser (next.config.ts keeps them 30 minutes) or prefetched before the
// save would still show the old rows when the user goes to it. It is the whole layout
// because one save can change Home, a subject's page and a list at once.
export const showChange = () => revalidatePath("/", "layout");

// `error` is a sentence to show the user. Without it, the change was saved.
export type ChangeResult = { error?: string };

// Every server action that saves something goes through here: it checks the
// session, checks the input, then runs `change` with row level security on.
// `change` returns the rows it changed, so an ID that is not the user's own,
// which row level security hides, is reported and never looks like a success.
export async function changeAsUser<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
  change: (
    tx: Tx,
    values: z.output<Schema>,
    ownerId: string,
  ) => Promise<unknown[]>,
): Promise<ChangeResult> {
  const user = await requireUser();

  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    const changed = await queryAsUser((tx) => change(tx, parsed.data, user.id));
    if (changed.length === 0) {
      return { error: "This is no longer here. Reload the page." };
    }
  } catch (error) {
    unstable_rethrow(error);
    console.error("A change was not saved.", describeError(error));
    return { error: "Not saved. Please try again." };
  }
  showChange();
  return {};
}
