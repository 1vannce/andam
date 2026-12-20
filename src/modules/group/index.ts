import type { ModuleManifest } from "../types";

// Group lead: a peer rating sheet. Putting group parts together into one file is on
// every subject's page, in the core, since any subject can need it.
export const group: ModuleManifest = {
  id: "group",
  name: "module.group",
  about: "module.groupAbout",
  formats: ["peer-rating"],
};
