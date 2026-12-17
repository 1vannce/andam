import type { Metadata } from "next";

export const metadata: Metadata = { title: "Saved work" };

// The list is in ./layout.tsx. This is the empty side beside it on a laptop.
export default function ItemsPage() {
  return (
    <p className="rounded-2xl bg-muted p-6 text-muted-foreground">
      Pick a saved work to read, edit or download it here.
    </p>
  );
}
