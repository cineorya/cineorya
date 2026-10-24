# syntax=docker/dockerfile:1
# Production image for the Next.js web app (apps/web) inside the Cineorya
# pnpm monorepo. Build context MUST be the monorepo root, e.g.:
#   docker build -f apps/web/Dockerfile .

ARG NODE_VERSION=24-alpine

# ---------------------------------------------------------------------------
# Stage 1: builder
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS builder

WORKDIR /workspace

RUN corepack enable && corepack prepare pnpm@12.10.1 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN pnpm install --frozen-lockfile

COPY apps/web apps/web
COPY packages/shared packages/shared

# NEXT_PUBLIC_* vars are inlined into the client bundle at build time, so
# the browser-reachable API URL must be supplied as a build ARG, not read
# from the container's runtime environment.
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}

RUN pnpm --filter web run build

# ---------------------------------------------------------------------------
# Stage 2: runner — minimal production runtime image using Next's
# standalone server output.
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS runner

ENV NODE_ENV=production
WORKDIR /app

RUN addgroup -S nodejs && adduser -S nextjs -G nodejs

# .next/standalone already contains a self-contained, traced node_modules
# for the app — it does NOT include .next/static or public/, which must be
# copied in separately. Standalone output nests the entry point under the
# app's workspace path (apps/web/server.js), since outputFileTracingRoot
# points at the monorepo root.
COPY --from=builder --chown=nextjs:nodejs /workspace/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /workspace/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /workspace/apps/web/public ./apps/web/public

USER nextjs

ENV PORT=3000 HOSTNAME=0.0.0.0
EXPOSE 3000

CMD ["node", "apps/web/server.js"]
