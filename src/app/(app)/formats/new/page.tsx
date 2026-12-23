import type { Icon } from "@phosphor-icons/react";
import {
  CaretRightIcon,
  ChalkboardTeacherIcon,
  CopyIcon,
  FileDashedIcon,
} from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { Say } from "@/components/say";
import { paperIcon } from "@/lib/subject-colors";
import type { PlainKey } from "@/lib/text";
import { FormatsSubpage } from "../formats-page";

export const metadata: Metadata = { title: "New format" };

const STARTS: { href: string; Icon: Icon; title: PlainKey; text: PlainKey }[] = [
  { href: "/formats/new/copy", Icon: CopyIcon, title: "own.copy", text: "own.copyText" },
  {
    href: "/formats/sample",
    Icon: ChalkboardTeacherIcon,
    title: "sample.title",
    text: "sample.startText",
  },
  { href: "/formats/new/empty", Icon: FileDashedIcon, title: "own.empty", text: "own.emptyText" },
];

// The three ways to start a format of her own.
export default function NewFormatPage() {
  return (
    <FormatsSubpage title={<Say k="own.title" />} text={<Say k="own.intro" />}>
      <ul className="space-y-3">
        {STARTS.map(({ href, Icon, title, text }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
            >
              <span aria-hidden className={paperIcon(null)}>
                <Icon weight="duotone" className="size-7" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xl font-semibold">
                  <Say k={title} />
                </span>
                <span className="block text-muted-foreground">
                  <Say k={text} />
                </span>
              </span>
              <CaretRightIcon aria-hidden className="size-5 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </FormatsSubpage>
  );
}
