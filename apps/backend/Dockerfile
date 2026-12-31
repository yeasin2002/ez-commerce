# Build from the repository root: docker build -f apps/backend/Dockerfile .
FROM node:22-bookworm-slim AS packages
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/backend/package.json apps/backend/
COPY apps/storefront/package.json apps/storefront/
COPY apps/storefront-template/package.json apps/storefront-template/

FROM packages AS build
RUN pnpm install --frozen-lockfile --filter @dtc/backend
COPY apps/backend apps/backend
WORKDIR /app/apps/backend
# NODE_ENV stays empty here: the build has no secrets, and production refuses to load without them
RUN node node_modules/@medusajs/cli/cli.js build --no-lint

FROM packages AS production-packages
RUN pnpm install --frozen-lockfile --prod --filter @dtc/backend

FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app/apps/backend
COPY --from=production-packages /app/node_modules /app/node_modules
COPY --from=production-packages /app/apps/backend/node_modules ./node_modules
COPY --from=build /app/apps/backend/.medusa/server ./
USER node
EXPOSE 9000
# Answers only after all modules are loaded
HEALTHCHECK --interval=15s --timeout=5s --start-period=90s --retries=4 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:9000/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "node_modules/@medusajs/cli/cli.js", "start"]
