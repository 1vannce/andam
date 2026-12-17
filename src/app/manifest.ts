import type { MetadataRoute } from "next";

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
  };
}
