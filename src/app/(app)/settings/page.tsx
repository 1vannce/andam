import {
  CaretRightIcon,
  GraduationCapIcon,
  IdentificationCardIcon,
  LifebuoyIcon,
  PaletteIcon,
  TranslateIcon,
} from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { PageTitle } from "@/components/page-title";
import { Bone, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { SignOutButton } from "@/components/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import { LANGUAGE_NAMES } from "@/lib/language";
import { getProfile } from "@/lib/profile";
import { requireUser } from "@/lib/session";
import { paperIcon, type SubjectColor } from "@/lib/subject-colors";
import { COURSES } from "@/lib/template-sections";
import { cn } from "@/lib/utils";
import { OldAddress } from "./old-address";
import { StorageMeter, StorageMeterBones } from "./storage-meter";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsMenu() {
  return (
    <div className="max-w-3xl space-y-6">
      <PageTitle>
        <Say k="nav.settings" />
      </PageTitle>
      <OldAddress />
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-muted p-4">
        <h2 className="sr-only">
          <Say k="settings.account" />
        </h2>
        <Suspense
          fallback={
            // The rows below say when it is still loading, so the card keeps its height.
            <Skeleton className="space-y-0 [&>.skeleton-late]:hidden">
              {/* The card is gray like the bones, so these are a step darker. */}
              <div className="flex items-center gap-4">
                <Bone className="size-14 shrink-0 rounded-xl bg-border" />
                <div className="space-y-2">
                  <Bone className="h-6 w-36 bg-border" />
                  <Bone className="h-4 w-44 bg-border" />
                </div>
              </div>
            </Skeleton>
          }
        >
          <Person />
        </Suspense>
        {/* Takes back the gap above the button's empty error line, so it sits in the middle. */}
        <div className="-mb-3">
          <SignOutButton />
        </div>
      </section>
      <Suspense
        fallback={
          <Skeleton>
            <RowsBones />
          </Skeleton>
        }
      >
        <Menu />
      </Suspense>
      <Suspense fallback={<StorageMeterBones />}>
        <StorageMeter />
      </Suspense>
      {/* Quiet, and away from the rows, so nobody opens it by mistake. */}
      <Link href="/settings/delete" className={buttonVariants({ variant: "ghost" })}>
        <Say k="deleteAccount.title" />
      </Link>
    </div>
  );
}

// The five rows: an icon, a name and the value under it.
const RowsBones = () => (
  <div className="space-y-3">
    {[0, 1, 2, 3, 4].map((i) => (
      <div
        key={i}
        className="flex items-center gap-4 rounded-xl border border-border bg-card p-4"
      >
        <Bone className="size-12 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1 space-y-2">
          <Bone className="h-6 w-32" />
          <Bone className="h-4 w-3/5" />
        </div>
        <Bone className="size-5 shrink-0" />
      </div>
    ))}
  </div>
);

async function Person() {
  const [user, profile] = await Promise.all([requireUser(), getProfile()]);
  const email = user.email ?? "";
  const name = profile?.name?.trim();
  return (
    <div className="flex min-w-0 items-center gap-4">
      <span
        aria-hidden
        className={cn(paperIcon("purple"), "size-14 rounded-xl text-2xl font-bold uppercase")}
      >
        {[...(name || email)][0]}
      </span>
      <div className="min-w-0">
        {name && <p className="text-xl font-semibold wrap-anywhere">{name}</p>}
        <p className="text-sm wrap-anywhere text-muted-foreground">{email}</p>
      </div>
    </div>
  );
}

async function Menu() {
  const profile = await getProfile();
  const language = LANGUAGE_NAMES[profile?.language ?? "en"];
  const mix = profile?.languageMix;
  const course =
    profile?.courseName ?? COURSES.find(({ id }) => id === profile?.course)?.name;

  return (
    <ul className="space-y-3">
      <Row
        href="/settings/details"
        Icon={IdentificationCardIcon}
        color="blue"
        title={<Say k="settings.details" />}
        value={<Say k="settings.detailsText" />}
      />
      <Row
        href="/settings/look"
        Icon={PaletteIcon}
        color="pink"
        title={<Say k="settings.look" />}
        value={
          <>
            <Say k={`theme.${profile?.theme ?? "black-and-white"}`} />,{" "}
            <span className="lowercase">
              <Say k={`mode.${profile?.mode ?? "system"}`} />
            </span>
          </>
        }
      />
      <Row
        href="/settings/language"
        Icon={TranslateIcon}
        color="yellow"
        title={<Say k="language.title" />}
        value={
          mix ? (
            <Say k="settings.mixed" args={[language, LANGUAGE_NAMES[mix]]} />
          ) : (
            <Say k="settings.noMix" args={[language]} />
          )
        }
      />
      <Row
        href="/course"
        Icon={GraduationCapIcon}
        color="orange"
        title={<Say k="course.title" />}
        value={course ?? <Say k="course.none" />}
      />
      <Row
        href="/settings/help"
        Icon={LifebuoyIcon}
        color="green"
        title={<Say k="settings.help" />}
        value={
          <>
            <Say k="settings.helpTours" />
            {/* Already installed: the page says nothing about it. */}
            <span className="[@media(display-mode:standalone)]:hidden">
              <Say k="settings.helpInstall" />
            </span>
          </>
        }
      />
    </ul>
  );
}

// A page of Settings: its name, and what is picked there now.
function Row({
  href,
  Icon,
  color,
  title,
  value,
}: {
  href: string;
  Icon: typeof PaletteIcon;
  color: SubjectColor;
  title: ReactNode;
  value: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
      >
        <span
          aria-hidden
          className={paperIcon(color)}
        >
          <Icon weight="duotone" className="size-7" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xl font-semibold">{title}</span>
          <span className="block text-sm wrap-anywhere text-muted-foreground">{value}</span>
        </span>
        <CaretRightIcon aria-hidden className="size-5 shrink-0" />
      </Link>
    </li>
  );
}
