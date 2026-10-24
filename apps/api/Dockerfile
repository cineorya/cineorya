# syntax=docker/dockerfile:1
# Production image for the NestJS API (apps/api) inside the Cineorya pnpm
# monorepo. Build context MUST be the monorepo root, e.g.:
#   docker build -f apps/api/Dockerfile .

ARG NODE_VERSION=24-alpine

# ---------------------------------------------------------------------------
# Stage 1: builder — installs full workspace deps (incl. devDependencies),
# generates the Prisma client, compiles TypeScript, and produces a clean,
# production-only node_modules for just the api package via `pnpm deploy`.
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS builder

# python3/make/g++ are required so node-gyp can rebuild bcrypt's native
# addon for musl libc; openssl is required by `prisma generate` to select
# and bundle the correct musl-targeted query engine binary.
RUN apk add --no-cache python3 make g++ openssl

WORKDIR /workspace

RUN corepack enable && corepack prepare pnpm@12.10.1 --activate

# Copy only workspace/package manifests first so `pnpm install` is cached
# across builds as long as dependencies don't change.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN pnpm install --frozen-lockfile

# Now copy full source and build.
COPY apps/api apps/api
COPY packages/shared packages/shared

RUN pnpm --filter api exec prisma generate
RUN pnpm --filter api run build

# Produce a flat, non-symlinked, production-only node_modules + package.json
# for the api package — avoids reasoning about pnpm's .pnpm content-store
# symlink layout across build stages.
RUN pnpm --filter api deploy --prod /deploy/api

# ---------------------------------------------------------------------------
# Stage 2: runner — minimal production runtime image.
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS runner

# openssl is required at runtime for Prisma's query engine binary to execute.
RUN apk add --no-cache openssl

ENV NODE_ENV=production
WORKDIR /app

RUN addgroup -S nodejs && adduser -S nestjs -G nodejs

COPY --from=builder --chown=nestjs:nodejs /deploy/api/node_modules ./node_modules
COPY --from=builder --chown=nestjs:nodejs /deploy/api/package.json ./package.json
COPY --from=builder --chown=nestjs:nodejs /workspace/apps/api/dist ./dist
COPY --from=builder --chown=nestjs:nodejs /workspace/apps/api/prisma ./prisma

RUN mkdir -p uploads/avatars && chown -R nestjs:nodejs uploads

USER nestjs

EXPOSE 3001

# Safe startup flow: apply any pending migrations, then start the compiled
# production build (never `nest start --watch`).
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && node dist/main.js"]
