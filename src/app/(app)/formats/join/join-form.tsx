"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useId, useLayoutEffect, useState, useTransition } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ClassPack } from "@/db/class-packs";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import { joinClassPack } from "../share/actions";

// Types a classmate's code, shows what is behind it, and adds it only after that.
export function JoinForm({
  code,
  pack,
  problem,
}: {
  code: string;
  pack?: ClassPack;
  problem?: "notFound" | "failed";
}) {
  const [typed, setTyped] = useState(code);
  const [added, setAdded] = useState<number>();
  const [looking, startLooking] = useTransition();
  const { pending, error, save } = useSave();
  const router = useRouter();
  const id = useId();
  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => () => setAdded(undefined), []);

  function join() {
    let count = 0;
    save(
      async () => {
        const result = await joinClassPack({ code });
        count = result.added ?? 0;
        return result;
      },
      { onSaved: () => setAdded(count) },
    );
  }

  return (
    <div className="space-y-8">
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          startLooking(() => router.replace(`/formats/join?code=${encodeURIComponent(typed.trim())}`));
        }}
      >
        <label htmlFor={id} className="block font-semibold">
          <Say k="join.code" />
        </label>
        <div className="flex flex-wrap gap-2">
          <Input
            id={id}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            required
            maxLength={40}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="bg-card sm:max-w-xs"
          />
          <Button type="submit" variant={pack ? "outline" : "default"} disabled={looking}>
            <Say k="join.look" />
          </Button>
        </div>
        <p role="alert" className="text-destructive empty:hidden">
          {problem && <Say k={`join.${problem}`} />}
        </p>
      </form>

      {pack && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold break-words">{pack.name}</h2>
            <p className="text-muted-foreground">
              <Say k="join.check" />
            </p>
          </div>
          <ul className="space-y-3">
            {pack.formats.map((format, i) => (
              <li key={i} className="rounded-xl border border-border bg-card">
                <details>
                  <summary className="cursor-pointer rounded-xl p-4 font-semibold break-words outline-none focus-visible:ring-3 focus-visible:ring-ring">
                    {format.name}
                  </summary>
                  <div className="space-y-4 px-4 pb-4">
                    <ol className="list-decimal space-y-2 pl-6">
                      {format.sections.map((section) => (
                        <li key={section.title} className="break-words">
                          <span className="font-semibold">{section.title}</span>
                          <span className="block text-sm text-muted-foreground">
                            {section.instructions}
                          </span>
                        </li>
                      ))}
                    </ol>
                    {format.rules.length > 0 && (
                      <div className="space-y-1">
                        <p className="font-semibold">
                          <Say k="formats.rules" />
                        </p>
                        <ul className="list-disc space-y-1 pl-6 text-sm text-muted-foreground">
                          {format.rules.map((rule, n) => (
                            <li key={n} className="break-words">
                              {rule}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
          <ErrorText>{error}</ErrorText>
          {added === undefined ? (
            <Button disabled={pending} onClick={join} className="max-sm:w-full">
              <Say k={pending ? "common.saving" : "join.add"} />
            </Button>
          ) : (
            <Link href="/formats" className={cn(buttonVariants(), "max-sm:w-full")}>
              <Say k="join.open" />
            </Link>
          )}
          <p role="status" className="font-semibold empty:hidden">
            {added !== undefined && <Say k="join.added" args={[added]} />}
          </p>
        </section>
      )}
    </div>
  );
}
