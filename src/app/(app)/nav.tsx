"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CardsIcon,
  CheckSquareIcon,
  FilesIcon,
  FileTextIcon,
  FoldersIcon,
  GearSixIcon,
  HouseIcon,
} from "@phosphor-icons/react/ssr";
import { Say } from "@/components/say";
import type { PlainKey } from "@/lib/text";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";

// `under` is the start of the other addresses that belong to the link. `wide` links
// show only in the side menu: a phone's bottom bar has room for four. There Home leads
// to saved work and Settings, and Formats to Study. `apart` starts a second group.
const LINKS: {
  href: string;
  under?: string;
  label: PlainKey;
  icon: typeof HouseIcon;
  wide?: boolean;
  apart?: boolean;
}[] = [
  { href: "/", label: "nav.home", icon: HouseIcon },
  { href: "/spaces", under: "/spaces/", label: "nav.spaces", icon: FoldersIcon },
  { href: "/tasks", label: "nav.tasksShort", icon: CheckSquareIcon },
  { href: "/study", label: "study.pageTitle", icon: CardsIcon, wide: true },
  { href: "/formats", under: "/fill/", label: "nav.formats", icon: FilesIcon },
  { href: "/items", under: "/items/", label: "nav.itemsShort", icon: FileTextIcon, wide: true, apart: true },
  { href: "/settings", under: "/settings/", label: "nav.settings", icon: GearSixIcon, wide: true },
];

// Within thumb reach at the bottom of a phone, in the side menu from 768 px.
export function NavLinks({ pathname }: { pathname?: string }) {
  const t = useText();
  return (
    <nav
      aria-label={t("nav.main")}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:static md:w-full md:border-0 md:bg-transparent md:pb-0"
    >
      <ul className="mx-auto flex max-w-md md:flex-col md:gap-1">
        {LINKS.map(({ href, under, label, icon: Icon, wide, apart }) => {
          const here = pathname === href;
          const current = here || Boolean(under && pathname?.startsWith(under));
          return (
            <li
              key={href}
              className={cn(
                "flex-1",
                wide && "max-md:hidden",
                apart && "md:mt-4 md:border-t md:border-border md:pt-4",
              )}
            >
              <Link
                href={href}
                aria-current={here ? "page" : current ? "true" : undefined}
                className={cn(
                  "flex min-h-15 flex-col items-center justify-center gap-1 text-center text-xs font-semibold text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset md:rounded-lg md:hover:bg-muted md:hover:text-foreground xl:min-h-11 xl:flex-row xl:justify-start xl:gap-3 xl:px-3 xl:text-base",
                  current &&
                    "text-primary md:bg-accent md:text-accent-foreground md:hover:bg-accent md:hover:text-accent-foreground",
                )}
              >
                {/* On a phone, the active tab has a soft pill behind its filled icon. */}
                <span
                  className={cn(
                    "flex h-8 w-12 items-center justify-center rounded-lg md:contents",
                    current && "bg-accent",
                  )}
                >
                  <Icon aria-hidden weight={current ? "fill" : "regular"} className="size-6 xl:size-5" />
                </span>
                <Say k={label} />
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
