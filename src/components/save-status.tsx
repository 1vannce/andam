import { CircleNotchIcon } from "@phosphor-icons/react/ssr";
import { Say } from "@/components/say";
import { cn } from "@/lib/utils";

// Says that a change is on its way to the account, then that it got there.
// Always in the page, so screen readers hear the change. It takes no room: the line is
// drawn in the gap above, or below with `below`, so nothing moves under a finger.
export function SaveStatus({
  pending,
  saved,
  below = false,
}: {
  pending: boolean;
  saved: boolean;
  below?: boolean;
}) {
  return (
    <div className="relative my-0! h-0">
      <p
        role="status"
        className={cn(
          "absolute left-0 flex items-center gap-2 text-sm text-muted-foreground",
          below ? "top-0" : "bottom-0",
        )}
      >
        {pending && (
          <>
            <CircleNotchIcon aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
            <Say k="common.saving" />
          </>
        )}
        {saved && <Say k="common.saved" />}
      </p>
    </div>
  );
}
