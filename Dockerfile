# syntax=docker/dockerfile:1
# Круизный сайт: Next standalone. Один образ - два сервиса (app и refresher), см. docker-compose.yml.
# Ключ Infoflot нужен только на сборке (каталог вшивается как запасной) и обновлятору в рантайме;
# в образ он НЕ попадает: передаётся build-secret и переменной окружения.

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# prebuild (npm run build) сам скачает каталог, если data/cruises.json нет или он старый.
RUN --mount=type=secret,id=infoflot_key \
    if [ -f /run/secrets/infoflot_key ]; then export INFOFLOT_KEY="$(cat /run/secrets/infoflot_key)"; fi; \
    npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3006 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
# Каталог из сборки - запасной (seed), а не статика: свежий (из тома обновлятора или этот) отдаёт маршрут
# app/assets/data/[file] из каталога с самым новым указателем, иначе статика в public перекрывала бы том.
RUN mv /app/public/assets/data /app/seed-data
ENV LIGHTSPEED_SEED_DIR=/app/seed-data
# Скрипты и ядро lightspeed нужны обновлятору (docker compose: сервис refresher).
COPY --from=build --chown=app:app /app/scripts ./scripts
COPY --from=build --chown=app:app /app/lib/lightspeed ./lib/lightspeed
RUN mkdir -p /lightspeed /app/data && chown -R app:app /lightspeed /app/data
USER app
EXPOSE 3006
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:3006/api/health || exit 1
CMD ["node", "server.js"]
