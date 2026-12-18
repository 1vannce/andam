import type { ReactNode } from "react";
import { Say } from "@/components/say";

export function PageTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">
      {children}
    </h1>
  );
}

export function Loading() {
  return (
    <p className="text-muted-foreground">
      <Say k="common.loading" />
    </p>
  );
}
