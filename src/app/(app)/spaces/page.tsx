import type { Metadata } from "next";

export const metadata: Metadata = { title: "Spaces" };

// The list is in ./layout.tsx. This is the empty side beside it on a laptop.
export default function SpacesPage() {
  return (
    <p className="rounded-2xl bg-muted p-6 text-muted-foreground">
      Pick a Space to see its saved work, files and tasks here.
    </p>
  );
}
