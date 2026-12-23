"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSave } from "@/lib/use-save";
import { MAX_PACK_NAME } from "../limits";
import { shareClassPack } from "./actions";
import { SHARED_HEADING } from "./shared-packs";

// Picks formats and makes a code for them.
export function ShareForm({ formats }: { formats: { id: string; name: string }[] }) {
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const { pending, error, save } = useSave();
  const id = useId();
  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => () => setDone(false), []);
  // Focus goes to the new code, above the form. The list with its heading can come a
  // render after the save, so each render looks until it is there.
  const toCode = useRef(false);
  useEffect(() => {
    const heading = toCode.current && document.getElementById(SHARED_HEADING);
    if (!heading) return;
    toCode.current = false;
    heading.focus();
  });

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        setDone(false);
        save(() => shareClassPack({ name, formatIds: picked }), {
          onSaved: () => {
            setName("");
            setPicked([]);
            setDone(true);
            toCode.current = true;
          },
        });
      }}
    >
      <div className="space-y-2">
        <label htmlFor={`${id}-name`} className="block font-semibold">
          <Say k="share.name" />
        </label>
        <p id={`${id}-name-note`} className="text-sm text-muted-foreground">
          <Say k="share.nameNote" />
        </p>
        <Input
          id={`${id}-name`}
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={MAX_PACK_NAME}
          required
          autoComplete="off"
          aria-describedby={`${id}-name-note`}
          className="bg-card sm:max-w-md"
        />
      </div>
      <fieldset className="min-w-0 space-y-3">
        <legend className="font-semibold">
          <Say k="share.pick" />
        </legend>
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {formats.map((format) => (
            <li key={format.id} className="min-w-0">
              <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 outline-offset-2 outline-ring has-checked:border-input has-checked:bg-accent has-checked:text-accent-foreground has-focus-visible:outline-3">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-accent-foreground outline-none"
                  checked={picked.includes(format.id)}
                  onChange={(event) =>
                    setPicked(
                      event.target.checked
                        ? [...picked, format.id]
                        : picked.filter((other) => other !== format.id),
                    )
                  }
                />
                <span className="min-w-0 break-words">{format.name}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <p className="text-muted-foreground">
        <Say k="share.check" />
      </p>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" disabled={pending} className="max-sm:w-full">
        <Say k={pending ? "common.saving" : "share.make"} />
      </Button>
      <p role="status" className="font-semibold empty:hidden">
        {done && <Say k="share.made" />}
      </p>
    </form>
  );
}
