# Build from the repository root: docker build -f apps/storefront/Dockerfile .
FROM node:22-bookworm-slim AS build
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/backend/package.json apps/backend/
COPY apps/storefront/package.json apps/storefront/
COPY apps/storefront-template/package.json apps/storefront-template/
RUN pnpm install --frozen-lockfile --filter storefront
COPY apps/storefront apps/storefront
WORKDIR /app/apps/storefront

# Next.js writes these into the pages, so a change needs a new build. None of them is secret.
ARG NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_MEDUSA_BACKEND_URL
ARG NEXT_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_DEFAULT_REGION=bd
ARG NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED=false
ARG NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED=false
ARG NEXT_PUBLIC_SENTRY_DSN
ARG MEDUSA_CLOUD_S3_HOSTNAME
ARG MEDUSA_CLOUD_S3_PATHNAME
ENV NEXT_TELEMETRY_DISABLED=1
RUN BUILD_STANDALONE=true node node_modules/next/dist/bin/next build

FROM node:22-bookworm-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=8000
WORKDIR /app
COPY --from=build /app/apps/storefront/.next/standalone ./
# Next.js saves cached pages and resized images in .next
COPY --from=build --chown=node:node /app/apps/storefront/.next/standalone/apps/storefront/.next ./apps/storefront/.next
COPY --from=build --chown=node:node /app/apps/storefront/.next/static ./apps/storefront/.next/static
COPY --from=build /app/apps/storefront/public ./apps/storefront/public
USER node
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=4 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8000/robots.txt').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/storefront/server.js"]
