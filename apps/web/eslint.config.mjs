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
    // Playwright browser QA suite — not React/Next.js code, so the
    // react-hooks ruleset doesn't apply (e.g. Playwright fixtures' `use`
    // parameter isn't a React Hook, but matches the naming heuristic).
    "e2e-browser/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
