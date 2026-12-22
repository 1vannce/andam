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
  NotebookIcon,
  NotePencilIcon,
  PlusIcon,
} from "@phosphor-icons/react/ssr";
import { Say } from "@/components/say";
import { buttonVariants } from "@/components/ui/button";
import { ADD_TASK, ADD_TASK_HASH } from "@/lib/tasks";
import type { PlainKey } from "@/lib/text";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";
import { BarMenu } from "./bar-menu";
import { useItemTab } from "./item-tab";

// `under` are the starts of the other addresses that belong to the link. A saved work's
// own page is in Notes or in Saved work, and says which (./item-tab.tsx).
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
  { href: "/notes", under: ["/items/new"], label: "nav.notes", icon: NotebookIcon },
  { href: "/study", under: ["/shelf"], label: "study.pageTitle", icon: CardsIcon },
];

// Under More on a phone. The side menu shows them all, after a line.
const MORE: NavLink[] = [
  { href: "/tasks", label: "nav.tasksShort", icon: CheckSquareIcon },
  { href: "/formats", under: ["/formats/", "/fill/"], label: "nav.formats", icon: FilesIcon },
  { href: "/items", label: "nav.itemsShort", icon: FileTextIcon },
  {
    href: "/settings",
    under: ["/settings/", "/course"],
    label: "nav.settings",
    icon: GearSixIcon,
  },
];

const LINKS = [...TABS, ...MORE];

// Pages with the round + on a phone. No page where something is written, read or answered.
const WITH_ADD = ["/", "/spaces", "/notes", "/study", "/tasks"];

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

// Within thumb reach at the bottom of a phone, in the side menu from 768 px.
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
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:static md:w-full md:border-0 md:bg-transparent md:pb-0"
    >
      <ul className="mx-auto flex max-w-md md:flex-col md:gap-1">
        {LINKS.map((link) => (
          <li
            key={link.href}
            className={cn(
              "min-w-0 flex-1",
              MORE.includes(link) && "max-md:hidden",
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
        <li className="min-w-0 flex-1 md:hidden">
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

// The round + above a phone's bottom bar: quick ways to start something. `pb-32` in
// ./layout.tsx is as tall as both, so the end of a page is never under them.
export function QuickAdd({ pathname }: { pathname?: string }) {
  const t = useText();
  if (!pathname || !WITH_ADD.includes(pathname)) return null;
  return (
    <BarMenu
      pathname={pathname}
      name={t("quick.open")}
      aria-label={t("quick.open")}
      links={[
        { href: "/items/new", label: "note.start", icon: NotePencilIcon },
        { href: "/formats", label: "quick.format", icon: FilesIcon },
        {
          href: `/tasks${ADD_TASK_HASH}`,
          label: "quick.task",
          icon: CheckSquareIcon,
          onClick(event) {
            // Already on Tasks, the list opens its form itself (./tasks/task-list.tsx) and
            // says so by preventing the event. While it still loads, the link does it.
            if (!window.dispatchEvent(new Event(ADD_TASK, { cancelable: true }))) {
              event.preventDefault();
            }
          },
        },
      ]}
      className={cn(
        buttonVariants(),
        "fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-10 size-13 rounded-full p-0 shadow-lg md:hidden",
      )}
    >
      <PlusIcon aria-hidden weight="bold" className="size-6" />
    </BarMenu>
  );
}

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
