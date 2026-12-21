"use client";

import { useId, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSave } from "@/lib/use-save";
import { addSpace } from "./actions";

export function AddSpace() {
  const [name, setName] = useState("");
  const { pending, error, save } = useSave();
  const id = useId();

  return (
    <form
      data-tour="subjects-add"
      className="max-w-xl space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        save(() => addSpace({ name }), { onSaved: () => setName("") });
      }}
    >
      <label htmlFor={id} className="block font-semibold">
        <Say k="spaces.newName" />
      </label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={80}
          autoComplete="off"
          className="bg-card"
        />
        <Button type="submit" variant="outline" disabled={pending}>
          <Say k={pending ? "common.adding" : "spaces.add"} />
        </Button>
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
