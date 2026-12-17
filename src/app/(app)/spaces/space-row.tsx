"use client";

import { useState } from "react";
import { ErrorText } from "@/components/error-text";
import { PaneLink } from "@/components/pane-link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSave } from "@/lib/use-save";
import { archiveSpace, renameSpace } from "./actions";

export function SpaceRow({
  id,
  name,
  archived = false,
}: {
  id: string;
  name: string;
  archived?: boolean;
}) {
  // The name being typed, or undefined when not renaming.
  const [newName, setNewName] = useState<string>();
  const { pending, error, save } = useSave();

  return (
    <li className="space-y-2 py-2">
      {newName === undefined ? (
        <div className="flex flex-wrap items-center gap-x-2">
          <PaneLink
            href={`/spaces/${id}`}
            className="min-w-0 flex-1 basis-36 rounded-lg py-2 text-lg font-medium break-words underline decoration-input underline-offset-4 hover:decoration-current aria-[current=page]:text-primary aria-[current=page]:decoration-current"
          >
            {name}
          </PaneLink>
          <div className="-mr-3 ml-auto flex">
            {!archived && (
              <Button
                variant="ghost"
                className="px-3"
                aria-label={`Rename ${name}`}
                onClick={() => setNewName(name)}
              >
                Rename
              </Button>
            )}
            <Button
              variant="ghost"
              className="px-3"
              aria-label={`${archived ? "Restore" : "Archive"} ${name}`}
              disabled={pending}
              onClick={() => save(() => archiveSpace({ id, archived: !archived }))}
            >
              {archived ? "Restore" : "Archive"}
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
            aria-label={`New name for ${name}`}
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            required
            maxLength={80}
            autoFocus
            autoComplete="off"
            className="flex-1 basis-40 bg-card"
          />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : "Save"}
          </Button>
          <Button variant="ghost" onClick={() => setNewName(undefined)}>
            Cancel
          </Button>
        </form>
      )}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}
