"use client";

import { PlusIcon } from "@phosphor-icons/react/ssr";
import { useRouter } from "next/navigation";
import { type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSave } from "@/lib/use-save";
import { addSpace } from "./actions";

// The top of Subjects: its title, the way to the study load, and the main button, which
// opens the box for a new subject's name. `tour` is the page's tour.
export function AddSpace({
  title,
  load,
  tour,
}: {
  title: ReactNode;
  load: ReactNode;
  tour: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // The box was opened by Home's link. The page tour waits until it closes, or it would
  // take the focus out of the box and leave out the hidden button.
  const [fromHome, setFromHome] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const router = useRouter();

  // Home's "Add a subject" leads to /spaces#add, with the box open. The mark is then taken
  // off the address, so going back or a reload does not open the box again. Next.js keeps
  // a page in memory after leaving it, so the box closes then.
  useLayoutEffect(() => {
    let frame = 0;
    if (window.location.hash === "#add") {
      frame = requestAnimationFrame(() => {
        setOpen(true);
        setFromHome(true);
      });
      router.replace("/spaces", { scroll: false });
    }
    return () => {
      cancelAnimationFrame(frame);
      setOpen(false);
      setFromHome(false);
    };
  }, [router]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {title}
        <div className="flex flex-wrap gap-3 max-sm:w-full max-sm:flex-col">
          {load}
          {/* While the box is open, its own Add is the main button. This one is only
              hidden, so Cancel can give the focus back to it. */}
          <Button
            ref={addButton}
            data-tour="subjects-add"
            className={open ? "hidden" : undefined}
            // A mouse press does not take the focus: the page tour would move on and scroll
            // the button away before the click. The focus goes to the name box anyway.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setOpen(true)}
          >
            <PlusIcon aria-hidden data-icon="inline-start" />
            <Say k="spaces.add" />
          </Button>
        </div>
      </div>
      {open && (
        <NameBox
          onCancel={() => {
            setOpen(false);
            setFromHome(false);
            // After the button shows again.
            requestAnimationFrame(() => addButton.current?.focus());
          }}
        />
      )}
      {/* The invite is fixed on the screen, so the gaps of this list must not move it. */}
      <div className="contents">{!fromHome && tour}</div>
    </div>
  );
}

// Closing it takes what was typed and any error with it.
function NameBox({ onCancel }: { onCancel: () => void }) {
  const [name, setName] = useState("");
  const { pending, error, save } = useSave();
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [added, setAdded] = useState<string>();

  return (
    <form
      className="space-y-4 rounded-xl bg-muted p-4"
      onSubmit={(event) => {
        event.preventDefault();
        // The box stays open for the next one, since subjects are often added in a row.
        setAdded(undefined);
        save(() => addSpace({ name }), {
          onSaved: () => {
            setAdded(name.trim());
            setName("");
            field.current?.focus();
          },
        });
      }}
    >
      <div className="max-w-xl space-y-2">
        <label htmlFor={id} className="block font-semibold">
          <Say k="spaces.newName" />
        </label>
        <Input
          ref={field}
          id={id}
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={80}
          autoFocus
          autoComplete="off"
          className="bg-card"
        />
      </div>
      <ErrorText>{error}</ErrorText>
      <p role="status" className="text-muted-foreground wrap-anywhere empty:hidden">
        {added && <Say k="spaces.added" args={[added]} />}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          <Say k={pending ? "common.adding" : "spaces.add"} />
        </Button>
        {/* Closing it now would hide whether the subject was added. */}
        <Button variant="ghost" disabled={pending} onClick={onCancel}>
          <Say k="common.cancel" />
        </Button>
      </div>
    </form>
  );
}
