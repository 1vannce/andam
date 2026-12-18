"use client";

import { useEffect, useId, useRef } from "react";
import { Say } from "@/components/say";
import { Sheets } from "@/components/sheets";
import { Button } from "@/components/ui/button";
import { store, useStored, welcomeKey } from "@/lib/device-store";

// Fills the screen once. Closing it is remembered on this device.
export function Welcome({ userId, message }: { userId: string; message: string }) {
  const seen = useStored(welcomeKey(userId));
  // `undefined` means not known yet. Showing nothing until then avoids a flash
  // of a message that was already closed.
  if (seen !== null) return null;
  return (
    <WelcomeDialog
      message={message}
      onClose={() => store(welcomeKey(userId), "1")}
    />
  );
}

const SECONDS_PER_WORD = 0.06;
const LONGEST_REVEAL = 3;

function WelcomeDialog({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  // Keeps the spaces and line breaks between the words.
  const pieces = message.split(/(\s+)/);
  const step = Math.min(SECONDS_PER_WORD, LONGEST_REVEAL / pieces.length);

  return (
    // Escape asks to cancel. The page decides, so it is remembered as closed.
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-primary text-primary-foreground dark:bg-accent dark:text-accent-foreground"
    >
      <div className="mx-auto flex min-h-full max-w-2xl flex-col items-start justify-center gap-8 px-6 py-12 [--sheets-check:var(--primary)] dark:[--sheets-check:var(--accent)]">
        <Sheets animate className="size-20 md:size-28" />
        <p
          id={id}
          className="max-w-full text-2xl leading-snug font-semibold break-words whitespace-pre-line md:text-4xl md:leading-snug"
        >
          {pieces.map((piece, i) =>
            piece.trim() ? (
              <span
                key={i}
                className="word max-w-full"
                style={{ animationDelay: `${0.9 + i * step}s` }}
              >
                {piece}
              </span>
            ) : (
              piece
            ),
          )}
        </p>
        <Button
          size="lg"
          onClick={onClose}
          className="bg-primary-foreground text-primary hover:bg-primary-foreground/90 focus-visible:ring-primary-foreground dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90 dark:focus-visible:ring-accent-foreground"
        >
          <Say k="home.open" />
        </Button>
      </div>
    </dialog>
  );
}
