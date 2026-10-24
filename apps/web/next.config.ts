import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Produces .next/standalone — a minimal, self-contained server bundle
  // (just the files next actually traces as needed, not the full
  // node_modules) that the production Dockerfile copies into a small
  // runtime image instead of shipping the whole monorepo.
  output: "standalone",
  // This app lives in a pnpm workspace (apps/web), so file tracing must be
  // rooted at the monorepo root to correctly resolve pnpm's hoisted
  // node_modules — otherwise the standalone build can silently omit
  // workspace-hoisted dependencies.
  outputFileTracingRoot: path.join(__dirname, "../.."),
  // Cineorya pages fetch client-side via TanStack Query, so static/PPR
  // caching of server-rendered output doesn't apply here — disabled to
  // avoid forcing Suspense boundaries around every dynamic hook.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
