"use client";

import { CopyIcon, EnvelopeSimpleIcon } from "@phosphor-icons/react/ssr";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Say } from "@/components/say";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { PlainKey } from "@/lib/text";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";

// The names in the menu. Only one of these goes in the email: never an address, an ID, a
// title or anything the user typed in Andam.
const PAGES = [
  "nav.home",
  "nav.spaces",
  "nav.notes",
  "study.pageTitle",
  "nav.tasks",
  "nav.formats",
  "nav.items",
  "nav.settings",
] as const satisfies PlainKey[];

// A line break in a mailto link is CR LF (RFC 6068).
export const reportLink = (email: string, subject: string, body: string) =>
  `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${body}\r\n`)}`;

// Opens the user's own mail app with the page's name filled in. Nothing is sent or saved
// by Andam. The address is also shown, for a device with no mail app.
export function ReportProblem({ email }: { email: string }) {
  const [page, setPage] = useState<(typeof PAGES)[number]>();
  const [copy, setCopy] = useState<"copied" | "blocked">();
  const address = useRef<HTMLParagraphElement>(null);
  const id = useId();
  const t = useText();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => () => setCopy(undefined), []);

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(email);
      setCopy("copied");
    } catch {
      // Blocked, or the page is not on https. Select it, ready to copy by hand.
      if (address.current) getSelection()?.selectAllChildren(address.current);
      setCopy("blocked");
    }
  }

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold">
          <Say k="report.title" />
        </h2>
        <p className="text-muted-foreground">
          <Say k="report.text" />
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-2 max-sm:w-full">
          <label htmlFor={`${id}-page`} className="block font-semibold">
            <Say k="report.page" />
          </label>
          <NativeSelect
            id={`${id}-page`}
            className="w-full bg-card sm:w-72"
            value={page ?? ""}
            onChange={(event) => setPage(PAGES.find((key) => key === event.target.value))}
          >
            <NativeSelectOption value="">{t("report.anyPage")}</NativeSelectOption>
            {PAGES.map((key) => (
              <NativeSelectOption key={key} value={key}>
                {t(key)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <a
          href={reportLink(
            email,
            page ? t("report.subject", t(page)) : t("report.subjectPlain"),
            t("report.body"),
          )}
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          <EnvelopeSimpleIcon aria-hidden data-icon="inline-start" />
          <Say k="report.write" />
        </a>
      </div>
      <div>
        <p className="text-sm text-muted-foreground">
          <Say k="report.noApp" />
        </p>
        <div className="flex items-center gap-1">
          <p ref={address} className="font-semibold wrap-anywhere">
            {email}
          </p>
          <Button
            variant="ghost"
            className="size-12 p-0 text-muted-foreground"
            aria-label={t("report.copy")}
            onClick={copyAddress}
          >
            <CopyIcon aria-hidden />
          </Button>
        </div>
        <p role="status" className="font-semibold empty:hidden">
          {copy && <Say k={`report.${copy}`} />}
        </p>
      </div>
    </section>
  );
}
