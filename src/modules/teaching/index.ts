import { ChalkboardTeacherIcon } from "@phosphor-icons/react/ssr";
import type { ModuleManifest } from "../types";

// Teaching: tests for learners, with an answer key and a table of specifications.
export const teaching: ModuleManifest = {
  id: "teaching",
  name: "module.teaching",
  about: "module.teachingAbout",
  color: "blue",
  Icon: ChalkboardTeacherIcon,
  formats: [
    "teacher-test",
    // For work after school. Added on the School to work page.
    "parent-letter",
    "class-record",
  ],
};
