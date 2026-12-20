import type { ReactNode } from "react";
import type { PlainKey } from "@/lib/text";

// What a module adds to the core. The core (src/lib, src/db, src/components) never
// imports a module: only routes in src/app read the list in ./index.ts.
export type ModuleManifest = {
  id: string;
  // Its name and one line about it, as app text keys.
  name: PlainKey;
  about: PlainKey;
  // The kinds of the starting formats it holds, from seed/templates.json.
  formats: string[];
  // A way to use saved work made with one of its formats, shown above the work.
  // `aiOn` is whether built-in AI help is on.
  workViews?: Record<string, (work: WorkViewProps) => ReactNode>;
};

export type WorkViewProps = { id: string; text: string; aiOn: boolean };
