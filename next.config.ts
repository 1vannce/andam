import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  experimental: {
    // Keep a visited page in the browser for 30 minutes, so going back to it does
    // not show "Loading..." again. `showChange` in src/lib/change-as-user.ts clears
    // the kept pages after a save, and so does reloading.
    staleTimes: { dynamic: 30 * 60 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
