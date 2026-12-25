"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CardsIcon,
  CheckSquareIcon,
  DotsThreeCircleIcon,
  FilesIcon,
  FileTextIcon,
  FoldersIcon,
  GearSixIcon,
  HouseIcon,
  NotePencilIcon,
  PlusIcon,
} from "@phosphor-icons/react/ssr";
import { Say } from "@/components/say";
import { buttonVariants } from "@/components/ui/button";
import { ADD_TASK_HASH } from "@/lib/tasks";
import type { PlainKey } from "@/lib/text";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";
import { BarMenu } from "./bar-menu";
import { useItemTab } from "./item-tab";

// `under` are the starts of the other addresses that belong to the link. A saved work's
// own page is in Study or in Saved work, and says which (./item-tab.tsx).
type NavLink = {
  href: string;
  under?: string[];
  label: PlainKey;
  icon: typeof HouseIcon;
};

// The tabs of a phone's bottom bar, which has room for five with More.
const TABS: NavLink[] = [
  { href: "/", label: "nav.home", icon: HouseIcon },
  { href: "/spaces", under: ["/spaces/"], label: "nav.spaces", icon: FoldersIcon },
  { href: "/formats", under: ["/formats/", "/fill/"], label: "nav.formats", icon: FilesIcon },
  { href: "/study", under: ["/study/", "/shelf", "/items/new"], label: "study.pageTitle", icon: CardsIcon },
];

// Under More on a phone. The side menu shows them all, after a line.
const MORE: NavLink[] = [
  { href: "/tasks", label: "nav.tasksShort", icon: CheckSquareIcon },
  { href: "/items", label: "nav.itemsShort", icon: FileTextIcon },
];

// Last in the side menu. A phone has the gear beside the logo, `SettingsGear` below.
const SETTINGS = {
  href: "/settings",
  under: ["/settings/", "/course"],
  label: "nav.settings",
  icon: GearSixIcon,
} satisfies NavLink;

const LINKS: NavLink[] = [...TABS, ...MORE, SETTINGS];

const TAB =
  "flex min-h-15 w-full flex-col items-center justify-center gap-1 text-center text-xs font-semibold text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset md:rounded-lg md:hover:bg-muted md:hover:text-foreground xl:min-h-11 xl:flex-row xl:justify-start xl:gap-3 xl:px-3 xl:text-base";
const CURRENT_TAB =
  "text-primary md:bg-accent md:text-accent-foreground md:hover:bg-accent md:hover:text-accent-foreground";

// On a phone, the active tab has a soft pill behind its filled icon.
function TabFace({ icon: Icon, label, current }: Pick<NavLink, "icon" | "label"> & { current: boolean }) {
  return (
    <>
      <span
        className={cn(
          "flex h-8 w-12 items-center justify-center rounded-lg md:contents",
          current && "bg-accent",
        )}
      >
        <Icon aria-hidden weight={current ? "fill" : "regular"} className="size-6 xl:size-5" />
      </span>
      <Say k={label} />
    </>
  );
}

// Within thumb reach at the bottom of a phone, in the side menu from 768 px. On a phone zoomed
// in to twice the size, it is under the logo instead, in rows, so it covers nothing.
// `itemTab` is the list that the open saved work is in. No link is marked until it is known.
export function NavLinks({ pathname, itemTab }: { pathname?: string; itemTab?: string }) {
  const t = useText();
  const onItem = pathname?.startsWith("/items/") && pathname !== "/items/new";
  const place = onItem ? itemTab : pathname;
  const current = LINKS.find(
    ({ href, under }) => place === href || under?.some((start) => place?.startsWith(start)),
  );
  const mark = (link: NavLink) =>
    link !== current ? undefined : pathname === link.href ? "page" : "true";
  const inMore = MORE.some((link) => link === current);

  return (
    <nav
      aria-label={t("nav.main")}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] max-[20rem]:static max-[20rem]:w-full max-[20rem]:border-0 max-[20rem]:bg-transparent max-[20rem]:pb-0 md:static md:w-full md:border-0 md:bg-transparent md:pb-0"
    >
      <ul className="mx-auto flex max-w-md max-[20rem]:flex-wrap md:flex-col md:gap-1">
        {LINKS.map((link) => (
          <li
            key={link.href}
            className={cn(
              "min-w-0 flex-1 max-[20rem]:flex-auto",
              !TABS.includes(link) && "max-md:hidden",
              link === MORE[0] && "md:mt-4 md:border-t md:border-border md:pt-4",
            )}
          >
            <Link
              href={link.href}
              aria-current={mark(link)}
              className={cn(TAB, link === current && CURRENT_TAB)}
            >
              <TabFace {...link} current={link === current} />
            </Link>
          </li>
        ))}
        <li className="min-w-0 flex-1 max-[20rem]:flex-auto md:hidden">
          <BarMenu
            pathname={pathname}
            name={t("nav.more")}
            links={MORE.map((link) => ({ ...link, mark: mark(link) }))}
            // The page that is open is in here.
            aria-current={inMore ? "true" : undefined}
            className={cn(TAB, inMore && CURRENT_TAB)}
          >
            <TabFace icon={DotsThreeCircleIcon} label="nav.more" current={inMore} />
          </BarMenu>
        </li>
      </ul>
    </nav>
  );
}

// The round + above a phone's bottom bar, on Home only: quick ways to start something. `pb-32`
// in ./layout.tsx is as tall as both, so the end of a page is never under them.
export function QuickAdd({ pathname }: { pathname?: string }) {
  const t = useText();
  if (pathname !== "/") return null;
  return (
    <BarMenu
      pathname={pathname}
      name={t("quick.open")}
      aria-label={t("quick.open")}
      links={[
        { href: "/items/new", label: "note.start", icon: NotePencilIcon },
        { href: "/formats", label: "quick.format", icon: FilesIcon },
        { href: `/tasks${ADD_TASK_HASH}`, label: "quick.task", icon: CheckSquareIcon },
      ]}
      className={cn(
        buttonVariants(),
        "fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] max-[20rem]:bottom-4 z-10 size-13 rounded-full p-0 shadow-lg md:hidden",
      )}
    >
      <PlusIcon aria-hidden weight="bold" className="size-6" />
    </BarMenu>
  );
}

// The gear beside the logo. As with a tab, it is filled in while Settings is open.
export function SettingsLink({ pathname }: { pathname?: string }) {
  const current = [SETTINGS.href, ...SETTINGS.under].some((start) => pathname?.startsWith(start));
  return (
    <Link
      href={SETTINGS.href}
      aria-current={!current ? undefined : pathname === SETTINGS.href ? "page" : "true"}
      className={cn(
        buttonVariants({ variant: "gray" }),
        "size-12 p-0 md:hidden",
        current && "bg-accent text-primary",
      )}
    >
      <GearSixIcon aria-hidden weight={current ? "fill" : "regular"} className="size-6" />
      <span className="sr-only">
        <Say k={SETTINGS.label} />
      </span>
    </Link>
  );
}

export const SettingsGear = () => <SettingsLink pathname={usePathname()} />;

export function Nav() {
  const pathname = usePathname();
  const itemTab = useItemTab();
  return (
    <>
      <NavLinks pathname={pathname} itemTab={itemTab} />
      <QuickAdd pathname={pathname} />
    </>
  );
}
