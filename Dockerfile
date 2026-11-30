# syntax=docker/dockerfile:1
# ── Stage 1: build the Expo web bundle ───────────────────────────────────────
FROM node:22-alpine AS build
RUN npm install -g pnpm@10.15.0
WORKDIR /app
COPY package.json pnpm-workspace.yaml .npmrc pnpm-lock.yaml ./
COPY apps/mobile/package.json apps/mobile/package.json
RUN pnpm install --frozen-lockfile
COPY apps/mobile apps/mobile
RUN pnpm --filter @gstvoice/mobile build:web

# ── Stage 2: tiny runtime — static UI + /api (Gemini proxy, config, handshake) ─
FROM node:22-alpine
WORKDIR /app/apps/mobile
ENV NODE_ENV=production PORT=3000
COPY --from=build /app/apps/mobile/dist ./dist
COPY --from=build /app/apps/mobile/server ./server
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server/index.mjs"]
