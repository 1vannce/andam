"use client";

import { ArrowsInIcon, ArrowsOutIcon } from "@phosphor-icons/react/ssr";
import { useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useFullScreen } from "@/lib/use-full-screen";
import { cn } from "@/lib/utils";
import { Say } from "./say";

// How a part looks in full screen, and the bar at its top with the way out.
export const FULL_SCREEN = "mx-auto w-full max-w-3xl flex-1 px-4 pb-8";
export const FULL_SCREEN_BAR = "sticky top-0 z-10 -mx-4 h-16 bg-background px-4 max-[20rem]:h-auto max-[20rem]:flex-wrap max-[20rem]:py-2";

export function FullScreenButton({
  on,
  disabled,
  onClick,
}: {
  on: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  const Icon = on ? ArrowsInIcon : ArrowsOutIcon;
  return (
    <Button
      variant="gray"
      disabled={disabled}
      // A tap must not take the cursor out of a note, which closes the keyboard.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      <Icon aria-hidden />
      <Say k={on ? "full.close" : "full.open"} />
    </Button>
  );
}

// Something to read, such as a saved work, with a button that shows only it.
export function FullScreenReader({ title, children }: { title: string; children: ReactNode }) {
  const part = useRef<HTMLDivElement>(null);
  const { on, toggle } = useFullScreen("read", part);
  return (
    <div ref={part} className={on ? FULL_SCREEN : "space-y-2"}>
      <div className={cn("flex items-center justify-end gap-4", on && FULL_SCREEN_BAR)}>
        {/* The page's own title is out of sight. */}
        {on && <h1 className="min-w-0 flex-1 truncate font-semibold">{title}</h1>}
        <FullScreenButton on={on} onClick={toggle} />
      </div>
      <div className={cn(on && "max-sm:-mx-4")}>{children}</div>
    </div>
  );
}
