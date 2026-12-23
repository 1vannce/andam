import { CompassToolIcon } from "@phosphor-icons/react/ssr";
import type { ModuleManifest } from "../types";

// Engineering: problem solutions, laboratory and design reports, and lists of plates.
export const engineering: ModuleManifest = {
  id: "engineering",
  name: "module.engineering",
  about: "module.engineeringAbout",
  color: "teal",
  Icon: CompassToolIcon,
  formats: [
    "engineering-problem-solution",
    "engineering-lab-report",
    "design-report",
    "plates-list",
    // For work after school. Added on the School to work page.
    "computation-sheet",
    "site-report",
  ],
};
