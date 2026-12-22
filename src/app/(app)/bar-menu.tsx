"use client";

import { Popover } from "@base-ui/react/popover";
import Link from "next/link";
import { useState, type ComponentProps, type MouseEvent } from "react";
import type { HouseIcon } from "@phosphor-icons/react/ssr";
import { Say } from "@/components/say";
import type { PlainKey } from "@/lib/text";
import { cn } from "@/lib/utils";

type MenuLink = {
  href: string;
  label: PlainKey;
  icon: typeof HouseIcon;
  // Set on the page that is open.
  mark?: "page" | "true";
  onClick?: (event: MouseEvent) => void;
};

// A button at the bottom of a phone that opens a short list of links above it: More, and
// the round + (./nav.tsx). `name` is what a screen reader calls the list, and the rest
// goes to the button. Escape, a tap elsewhere or a pick closes it.
export function BarMenu({
  pathname,
  name,
  links,
  ...button
}: {
  pathname?: string;
  name: string;
  links: MenuLink[];
} & Omit<ComponentProps<typeof Popover.Trigger>, "name">) {
  // The address it was opened on. The bar stays while pages change, so going to another
  // one, such as with the phone's Back, closes it.
  const [openOn, setOpenOn] = useState<string>();
  if (openOn !== undefined && openOn !== pathname) setOpenOn(undefined);

  return (
    <Popover.Root
      open={openOn !== undefined && openOn === pathname}
      onOpenChange={(open) => setOpenOn(open ? pathname : undefined)}
    >
      <Popover.Trigger {...button} />
      <Popover.Portal>
        <Popover.Positioner
          side="top"
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="z-20 md:hidden"
        >
          <Popover.Popup
            aria-label={name}
            className="min-w-56 rounded-xl border border-border bg-card p-2 text-card-foreground shadow-lg outline-none"
          >
            <ul>
              {links.map(({ href, label, icon: Icon, mark, onClick }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={mark}
                    onClick={(event) => {
                      onClick?.(event);
                      setOpenOn(undefined);
                    }}
                    className={cn(
                      "flex min-h-13 items-center gap-3 rounded-lg px-3 font-semibold outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset active:bg-muted",
                      mark && "bg-accent text-accent-foreground hover:bg-accent",
                    )}
                  >
                    <Icon
                      aria-hidden
                      weight={mark ? "fill" : "regular"}
                      className="size-6 shrink-0"
                    />
                    <Say k={label} />
                  </Link>
                </li>
              ))}
            </ul>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
