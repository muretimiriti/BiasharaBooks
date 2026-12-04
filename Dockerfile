# syntax=docker/dockerfile:1

# Only the deps/builder stages need pnpm; runner only ever runs the prebuilt
# `node server.js`, so it does not inherit corepack from a shared base.
FROM node:22-alpine AS base

# ---- deps: install with full lockfile, cached separately from source ----
FROM base AS deps
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm config set fetch-retries 5 \
  && pnpm config set fetch-retry-maxtimeout 120000 \
  && pnpm install --frozen-lockfile

# ---- builder: generate the Prisma client, then build the standalone app ----
# Prisma 7 + the pg driver adapter generate a pure-JS client with no native
# query-engine binary, so there's no glibc/musl engine mismatch to manage.
FROM base AS builder
RUN corepack enable
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm prisma generate
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

# ---- runner: minimal runtime image, non-root user ----
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Patch OS packages (the node:22-alpine base can lag a few Alpine point
# releases behind), then strip npm/npx/corepack and their vendored
# node_modules -- unused at runtime (we only ever run `node server.js`) and
# the actual source of the "cross-spawn", "tar", "pacote" etc. HIGH/CRITICAL
# findings Trivy flagged: npm's own bundled dependencies, not our app's.
RUN apk upgrade --no-cache \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
