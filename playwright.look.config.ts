import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

// `npm run look`: saves pictures of the screens. It uses the same test servers as the browser
// tests, which never run this file, since its name does not end in .spec.ts.
export default defineConfig({
  ...base,
  testMatch: "*.look.ts",
  outputDir: "test-results-look", // keeps the traces of the last browser test run
  retries: 0,
  reporter: "list",
  projects: [{ name: "look", use: devices["Desktop Chrome"] }],
});
