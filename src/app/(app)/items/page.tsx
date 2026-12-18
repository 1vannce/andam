import type { Metadata } from "next";
import { Say } from "@/components/say";

export const metadata: Metadata = { title: "Saved work" };

// The list is in ./layout.tsx. This is the empty side beside it on a laptop.
export default function ItemsPage() {
  return (
    <p className="rounded-2xl bg-muted p-6 text-muted-foreground">
      <Say k="items.pick" />
    </p>
  );
}
