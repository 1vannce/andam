import type { ModuleManifest } from "../types";

// Research and field study: a research outline, consent letters, observation logs
// and reflection journals. Hours logs wait for a database change.
export const research: ModuleManifest = {
  id: "research",
  name: "module.research",
  about: "module.researchAbout",
  formats: ["research-outline", "consent-letter", "observation-log", "reflection-journal"],
};
