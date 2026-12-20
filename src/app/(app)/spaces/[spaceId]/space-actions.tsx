"use client";

import { useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { archiveSpace, renameSpace } from "../actions";

// Rename or archive the subject, or bring an archived one back.
export function SpaceActions({
  id,
  name,
  archived,
}: {
  id: string;
  name: string;
  archived: boolean;
}) {
  // The name being typed, or undefined when not renaming.
  const [newName, setNewName] = useState<string>();
  const { pending, error, save } = useSave();
  const t = useText();

  // Next.js keeps this page in memory after leaving it. A half-typed name must not wait there.
  useLayoutEffect(() => () => setNewName(undefined), []);

  return (
    <div className="space-y-2">
      {newName === undefined ? (
        <div className="flex flex-wrap gap-2">
          {!archived && (
            <Button
              variant="outline"
              aria-label={t("spaces.renameNamed", name)}
              onClick={() => setNewName(name)}
            >
              <Say k="spaces.rename" />
            </Button>
          )}
          <Button
            variant="outline"
            aria-label={t(archived ? "spaces.restoreNamed" : "spaces.archiveNamed", name)}
            disabled={pending}
            onClick={() => save(() => archiveSpace({ id, archived: !archived }))}
          >
            <Say k={archived ? "spaces.restore" : "spaces.archive"} />
          </Button>
        </div>
      ) : (
        <form
          className="flex max-w-xl flex-wrap items-center gap-2"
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
    </div>
  );
}
