FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ENV VITE_LOCAL_MODE=true VITE_ENABLE_DEMO=false
RUN npm run build

FROM node:22-bookworm-slim AS api
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 ORGANIZEME_DB=/data/organizeme.sqlite
WORKDIR /app
COPY --chown=node:node server ./server
COPY --chown=node:node src/data/demo-links.json ./src/data/demo-links.json
RUN mkdir /data /backups && chown node:node /data /backups
USER node
EXPOSE 8787
CMD ["node", "server/index.mjs"]

FROM caddy:2-alpine AS web
COPY --from=build /app/dist /srv
COPY deploy/Caddyfile /etc/caddy/Caddyfile
