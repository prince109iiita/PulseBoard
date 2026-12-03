# One image, two services: the API (default command) and the worker (command overridden in docker-compose).

FROM node:22-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

# 1. Install all dependencies (cached until package files change)
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# 2. Compile TypeScript, then drop dev-only packages
FROM deps AS build
COPY prisma ./prisma
RUN npx prisma generate
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

# 3. Small runtime image: no TypeScript sources, no dev tools, runs as a non-root user
FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/dist ./dist
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s CMD wget -qO- http://localhost:4000/api/health || exit 1
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
