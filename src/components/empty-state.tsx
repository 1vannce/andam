import { BooksIcon } from "@phosphor-icons/react/ssr";
import type { ReactNode } from "react";

// What an empty screen shows: an icon, what goes here, an example, and one button.
export function EmptyState({
  title,
  example,
  children,
}: {
  title: ReactNode;
  example: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-4 rounded-xl bg-muted p-4">
      <BooksIcon aria-hidden weight="duotone" className="size-16 text-primary" />
      <div className="space-y-2">
        <p className="text-xl font-semibold">{title}</p>
        <p className="text-muted-foreground">{example}</p>
      </div>
      {children}
    </div>
  );
}
