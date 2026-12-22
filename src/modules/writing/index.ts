import { PencilLineIcon } from "@phosphor-icons/react/ssr";
import type { ModuleManifest } from "../types";

// Writing: letters, scripts and a cleanup of her own answers.
export const writing: ModuleManifest = {
  id: "writing",
  name: "module.writing",
  about: "module.writingAbout",
  color: "yellow",
  Icon: PencilLineIcon,
  formats: ["letter", "script", "answer-cleanup"],
};
