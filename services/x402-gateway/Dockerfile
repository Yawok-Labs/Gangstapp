# syntax=docker/dockerfile:1
# Build from the repo root: docker build -f services/x402-gateway/Dockerfile .

FROM node:24.21.0-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable && corepack prepare pnpm@12.26.0 --activate
WORKDIR /app

# Production dependencies of the gateway and its workspace packages only.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY services/x402-gateway/package.json services/x402-gateway/
COPY packages/collection/package.json packages/collection/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --prod --filter @gangstapp/x402-gateway...

FROM node:24.21.0-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps --chown=node:node /app ./
COPY --chown=node:node packages/collection/src packages/collection/src
COPY --chown=node:node services/x402-gateway/src services/x402-gateway/src
COPY --chown=node:node services/x402-gateway/tsconfig.json services/x402-gateway/
COPY --chmod=755 services/x402-gateway/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
# Data directory for orders and receipts (mount a volume here).
RUN mkdir -p /data && chown node:node /data
WORKDIR /app/services/x402-gateway
EXPOSE 8402
# Starts as root only to fix the volume's owner, then runs as `node`.
ENTRYPOINT ["docker-entrypoint.sh"]
# tsx loads the TypeScript sources (also the shared @gangstapp/collection package).
CMD ["node", "--import", "tsx", "src/main.ts"]
