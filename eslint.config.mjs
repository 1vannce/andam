import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Playwright's output:
    "playwright-report/**",
    "test-results/**",
    "test-results-look/**",
    "look/**",
    // Copied by scripts/copy-reader.mjs:
    "public/reader/**",
  ]),
]);

export default eslintConfig;
