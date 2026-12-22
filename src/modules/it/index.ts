import { DesktopIcon } from "@phosphor-icons/react/ssr";
import type { ModuleManifest } from "../types";

// IT: networking labs, code exercises, and the documents of a system project.
export const it: ModuleManifest = {
  id: "it",
  name: "module.it",
  about: "module.itAbout",
  color: "orange",
  Icon: DesktopIcon,
  formats: [
    "networking-lab",
    "programming-activity",
    "database-design",
    "use-case-document",
    "system-flow",
    "test-checklist",
    // For work after school. Added on the School to work page.
    "readme-file",
    "pull-request",
    "work-ticket",
  ],
};
