"use client";

import { CopyIcon } from "@phosphor-icons/react/ssr";
import { DeleteButton } from "@/components/delete-button";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { useCopy } from "@/lib/use-copy";
import { useText } from "@/lib/use-text";
import { stopSharing } from "./actions";

type Pack = { id: string; name: string; code: string; formats: string; joined: number };

export const SHARED_HEADING = "shared-packs-heading";

// What the user shares now, newest first, with the code to give to classmates.
export function SharedPacks({ packs }: { packs: Pack[] }) {
  return (
    <section className="space-y-4">
      <div className="space-y-1">
        {/* The share form moves the focus here once a code is made. */}
        <h2 id={SHARED_HEADING} tabIndex={-1} className="text-xl font-semibold">
          <Say k="share.yours" />
        </h2>
        <p className="text-sm text-muted-foreground">
          <Say k="share.stopNote" />
        </p>
      </div>
      <ul className="space-y-3">
        {packs.map((pack) => (
          <li key={pack.id} className="space-y-3 rounded-xl border border-border bg-card p-4">
            <SharedPack {...pack} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function SharedPack({ id, name, code, formats, joined }: Pack) {
  const { copied, copy } = useCopy();
  const t = useText();
  return (
    <>
      <div className="space-y-1">
        <h3 className="font-semibold break-words">{name}</h3>
        <p className="text-sm break-words text-muted-foreground">{formats}</p>
        <p className="text-sm text-muted-foreground">
          <Say k="share.joined" args={[joined]} />
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xl font-semibold tracking-wide select-all">{code}</p>
        <Button variant="outline" aria-label={t("share.copyNamed", name)} onClick={() => copy(code)}>
          <CopyIcon aria-hidden data-icon="inline-start" />
          <Say k="share.copy" />
        </Button>
      </div>
      <p role="status" className="text-muted-foreground empty:hidden">
        {copied && <Say k={copied === "copied" ? "share.copied" : "share.copyBlocked"} />}
      </p>
      <div>
        <DeleteButton name={name} action={() => stopSharing({ id })} />
      </div>
    </>
  );
}
