import type { MetadataRoute } from "next";
import { ADD_TASK_HASH } from "@/lib/tasks";

const SHORTCUT_ICONS = [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }];

// Lets a phone install Andam. src/proxy.ts makes these exact files public,
// since the browser fetches them without signing in.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Andam",
    short_name: "Andam",
    description: "A private study and work app.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    // What a long press on the installed app's icon offers. In English only, since a phone
    // keeps one copy of this file, whatever the language of the app.
    shortcuts: [
      { name: "Add task", url: `/tasks${ADD_TASK_HASH}`, icons: SHORTCUT_ICONS },
      { name: "Write a note", url: "/items/new", icons: SHORTCUT_ICONS },
    ],
  };
}
