"use client";

import { useState } from "react";
import { ErrorText } from "@/components/error-text";
import { PaneLink } from "@/components/pane-link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Say } from "@/components/say";
import { DOT, type SubjectColor } from "@/lib/subject-colors";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import { useText } from "@/lib/use-text";
import { archiveSpace, renameSpace } from "./actions";

export function SpaceRow({
  id,
  name,
  color = null,
  archived = false,
}: {
  id: string;
  name: string;
  color?: SubjectColor | null;
  archived?: boolean;
}) {
  // The name being typed, or undefined when not renaming.
  const [newName, setNewName] = useState<string>();
  const { pending, error, save } = useSave();
  const t = useText();

  return (
    <li className="space-y-2 py-2">
      {newName === undefined ? (
        <div className="flex flex-wrap items-center gap-x-2">
          {color && (
            <span aria-hidden className={cn("size-3 shrink-0 rounded-full ring-1 ring-foreground/20", DOT[color])} />
          )}
          <PaneLink
            href={`/spaces/${id}`}
            // On a laptop the list clips at 4 px, so with no dot before it the link
            // starts at the edge and keeps its focus ring.
            className={cn(
              "min-w-0 flex-1 basis-36 -ml-2 rounded-lg px-2 py-2 text-xl font-semibold break-words underline decoration-input underline-offset-4 hover:decoration-current aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground aria-[current=page]:decoration-current",
              !color && "lg:ml-0",
            )}
          >
            {name}
          </PaneLink>
          <div className="-mr-3 ml-auto flex lg:mr-0">
            {!archived && (
              <Button
                variant="ghost"
                className="px-3"
                aria-label={t("spaces.renameNamed", name)}
                onClick={() => setNewName(name)}
              >
                <Say k="spaces.rename" />
              </Button>
            )}
            <Button
              variant="ghost"
              className="px-3"
              aria-label={t(archived ? "spaces.restoreNamed" : "spaces.archiveNamed", name)}
              disabled={pending}
              onClick={() => save(() => archiveSpace({ id, archived: !archived }))}
            >
              <Say k={archived ? "spaces.restore" : "spaces.archive"} />
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            save(() => renameSpace({ id, name: newName }), {
              onSaved: () => setNewName(undefined),
            });
          }}
        >
          <Input
            aria-label={t("spaces.newNameFor", name)}
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            required
            maxLength={80}
            autoFocus
            autoComplete="off"
            className="flex-1 basis-40 bg-card"
          />
          <Button type="submit" disabled={pending}>
            <Say k={pending ? "common.saving" : "common.save"} />
          </Button>
          <Button variant="ghost" onClick={() => setNewName(undefined)}>
            <Say k="common.cancel" />
          </Button>
        </form>
      )}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}
