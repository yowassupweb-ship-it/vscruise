#!/usr/bin/env bash
# Выкладка круизного сайта на сервер корпа БЕЗ сборки на сервере (там 1 ГБ ОЗУ, он делит память с корпсайтом).
# Сборка делается локально (npm run build, output: standalone), на сервер едет готовый релиз.
#
#   NEXT_PUBLIC_SITE_URL=https://cruise.shar-os.ru npm run build      # из каталога проекта
#   deploy/push.sh root@89.108.79.178 [каталог-проекта]      # сервер с 26.11.2026 (прежний 212.192.14.221 выведен)
#
# Что делает: собирает архив (standalone + static + public + scripts обновлятора + данные), кладёт в
# /var/www/site-cruise/releases/<время>, переключает симлинк current, перезапускает site-cruise и проверяет 200.
# Если сайт не ответил, возвращает прежний релиз. Старые релизы чистит сам сервер (site-cruise-cleanup: остаются текущий и предыдущий).
# Разовая настройка сервера (юниты, nginx, пароль, certbot): см. deploy/nginx-cruise.conf и *.service.
set -euo pipefail
HOST="${1:?usage: push.sh user@host [project-dir]}"
SRC="${2:-.}"
cd "$SRC"
[ -f .next/standalone/server.js ] || { echo "нет .next/standalone: сначала npm run build"; exit 1; }

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
cp -a .next/standalone/. "$STAGE/"
mkdir -p "$STAGE/.next"
cp -a .next/static "$STAGE/.next/static"
# Standalone уже кладёт свой public (то, что попало в трассировку: assets/ships, data). Копируем содержимое
# поверх, а не папку целиком: иначе она ляжет в public/public, и css, иконки и шрифты сайт не найдёт (404).
mkdir -p "$STAGE/public"
cp -a public/. "$STAGE/public/"
# Каталог из сборки - запасной (seed): свежий лежит в /var/lib/site-cruise/lightspeed и подхватывается сам.
mv "$STAGE/public/assets/data" "$STAGE/seed-data"
# Для обновлятора каталога (cruise-refresh.timer): скрипты, ядро lightspeed и текущие данные.
mkdir -p "$STAGE/lib" "$STAGE/data"
cp -a scripts "$STAGE/scripts"
cp -a lib/lightspeed "$STAGE/lib/lightspeed"
cp data/cruises.json "$STAGE/data/cruises.json"

STAMP="$(date +%Y%m%d-%H%M%S)"
tar -czf - -C "$STAGE" . | ssh "$HOST" "mkdir -p /var/www/site-cruise/releases/$STAMP && tar -xzf - -C /var/www/site-cruise/releases/$STAMP --no-same-owner"
ssh "$HOST" "bash -s" <<REMOTE
set -euo pipefail
cd /var/www/site-cruise
chown -R www-data:www-data releases/$STAMP
PREV=\$(readlink current || true)
ln -sfn releases/$STAMP current.new && mv -T current.new current
systemctl restart site-cruise
ok=0
for _ in \$(seq 1 30); do
  [ "\$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3006/api/health)" = 200 ] && { ok=1; break; }
  sleep 1
done
if [ "\$ok" != 1 ]; then
  echo "сайт не ответил 200, откат на \$PREV"
  [ -n "\$PREV" ] && { ln -sfn "\$PREV" current.new && mv -T current.new current && systemctl restart site-cruise; }
  exit 1
fi
echo "релиз $STAMP выложен"
# Прогрев кэша фото и страниц в фоне: после выкладки кэш оптимизатора пуст, а первый заход иначе ждёт сжатия на слабом сервере.
(cd current && nohup node scripts/warm.mjs http://127.0.0.1:3006 >/var/log/site-cruise-warm.log 2>&1 &) || true
REMOTE
