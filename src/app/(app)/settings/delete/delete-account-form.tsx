"use client";

import { useId, useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button, WRAPPING } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clearDevice } from "@/lib/device-store";
import { useSave } from "@/lib/use-save";
import { deleteAccount } from "./actions";
import { DELETE_WORD } from "./word";

export function DeleteAccountForm() {
  const [word, setWord] = useState("");
  const { pending, error, save } = useSave();
  const id = useId();

  // Next.js keeps this page in memory after leaving it. The typed word must not wait there.
  useLayoutEffect(() => () => setWord(""), []);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        save(() => deleteAccount({ word }), {
          onSaved: () => {
            clearDevice();
            // A full page load, since Next.js keeps visited pages in memory.
            window.location.replace("/sign-in?deleted=1");
          },
        });
      }}
    >
      <div className="max-w-sm space-y-2">
        <label htmlFor={id} className="block font-semibold">
          <Say k="deleteAccount.type" args={[DELETE_WORD]} />
        </label>
        <Input
          id={id}
          value={word}
          onChange={(event) => setWord(event.target.value)}
          required
          maxLength={20}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="bg-card"
        />
      </div>
      <Button type="submit" variant="destructive" disabled={pending} className={WRAPPING}>
        <Say k={pending ? "delete.busy" : "deleteAccount.now"} />
      </Button>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
