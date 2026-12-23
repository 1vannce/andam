"use client";

import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button, WRAPPING } from "@/components/ui/button";
import { useSave } from "@/lib/use-save";
import { requestPack } from "./actions";

// For someone whose course is not on the list: asks for its own formats. Only counted, so the
// maker sees which course to add next (`npm run courses`).
export function RequestPack({ courseName, asked }: { courseName: string; asked: boolean }) {
  const { pending, error, save } = useSave();
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <h2 className="text-xl font-semibold break-words">
        <Say k="request.title" args={[courseName]} />
      </h2>
      <p className="text-muted-foreground">
        <Say k="request.text" />
      </p>
      {!asked && (
        <Button
          variant="outline"
          className={WRAPPING}
          disabled={pending}
          onClick={() => save(() => requestPack())}
        >
          <Say k="request.ask" />
        </Button>
      )}
      <p role="status" className="font-semibold empty:hidden">
        {asked && <Say k="request.done" />}
      </p>
      <ErrorText>{error}</ErrorText>
    </section>
  );
}
