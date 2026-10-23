import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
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
