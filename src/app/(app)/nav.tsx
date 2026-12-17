"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderIcon, HouseIcon, ListChecksIcon, SettingsIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Home", icon: HouseIcon },
  { href: "/spaces", label: "Spaces", icon: FolderIcon },
  { href: "/tasks", label: "Tasks", icon: ListChecksIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
] as const;

// Within thumb reach at the bottom of a phone, in the top bar from 768 px.
export function NavLinks({ pathname }: { pathname?: string }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:static md:border-0 md:bg-transparent md:pb-0"
    >
      <ul className="mx-auto flex max-w-md md:gap-1">
        {LINKS.map(({ href, label, icon: Icon }) => {
          const current = pathname === href;
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-15 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset md:min-h-11 md:flex-row md:gap-2 md:rounded-lg md:px-3 md:text-base md:hover:bg-muted md:hover:text-foreground",
                  current && "text-primary md:text-primary",
                )}
              >
                <Icon aria-hidden className="size-6 md:size-5" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function Nav() {
  return <NavLinks pathname={usePathname()} />;
}
