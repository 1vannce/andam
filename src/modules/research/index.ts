import { MagnifyingGlassIcon } from "@phosphor-icons/react/ssr";
import type { ModuleManifest } from "../types";

// Research and field study: a research outline, consent letters, observation logs,
// reflection journals, and the logs of field study visits and practice teaching.
export const research: ModuleManifest = {
  id: "research",
  name: "module.research",
  about: "module.researchAbout",
  color: "pink",
  Icon: MagnifyingGlassIcon,
  formats: [
    "research-outline",
    "consent-letter",
    "observation-log",
    "reflection-journal",
    "field-study-log",
    "practice-teaching-log",
  ],
};
