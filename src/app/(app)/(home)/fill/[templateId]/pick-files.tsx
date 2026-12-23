import { Say } from "@/components/say";
import type { SendFile } from "@/lib/send-files";

// The user's own uploads in the chosen Space, to tick the ones that go with the prompt.
// What goes, and how, is on the next screen (./send-screen.tsx).
export function PickFiles({
  files,
  ids,
  onPick,
}: {
  files: SendFile[];
  // The ticked ones, kept by the page, since they are named in the prompt.
  ids: string[];
  onPick: (id: string, on: boolean) => void;
}) {
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="font-semibold">
        <Say k="send.title" />
      </legend>
      <p className="text-sm text-muted-foreground">
        <Say k="send.fromSpace" />
      </p>
      <ul className="space-y-1">
        {files.map(({ id, title }) => (
          <li key={id}>
            <label className="flex min-h-12 min-w-0 items-center gap-3 wrap-anywhere">
              <input
                type="checkbox"
                checked={ids.includes(id)}
                onChange={(event) => onPick(id, event.target.checked)}
                className="size-5 shrink-0 accent-primary"
              />
              {title}
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
