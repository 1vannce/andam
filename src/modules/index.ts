import { business } from "./business";
import { engineering } from "./engineering";
import { group } from "./group";
import { it } from "./it";
import { research } from "./research";
import { study } from "./study";
import { teaching } from "./teaching";
import type { ModuleManifest } from "./types";
import { writing } from "./writing";

export type { ModuleManifest } from "./types";

// Every module, in the order the Formats page shows them.
export const MODULES: ModuleManifest[] = [
  study,
  writing,
  teaching,
  group,
  research,
  it,
  engineering,
  business,
];

// The module that holds a format, if any.
export const moduleOf = (kind: string) =>
  MODULES.find((entry) => entry.formats.includes(kind));

// The view a module offers for saved work made with this format, if any.
export const workViewFor = (kind: string | undefined) =>
  kind ? moduleOf(kind)?.workViews?.[kind] : undefined;
