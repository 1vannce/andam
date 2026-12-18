import type { ReactNode } from "react";

// What an empty screen shows: what goes here, an example, and one button.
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
    <div className="space-y-5 rounded-2xl bg-muted p-6">
      <div className="space-y-1.5">
        <p className="text-lg font-semibold">{title}</p>
        <p className="text-muted-foreground">{example}</p>
      </div>
      {children}
    </div>
  );
}
