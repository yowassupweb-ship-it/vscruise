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
SOURCE="${CRUISE_SOURCE:-${NEXT_PUBLIC_CRUISE_SOURCE:-infoflot}}"
cd "$SRC"
[ -f .next/standalone/server.js ] || { echo "нет .next/standalone: сначала npm run build"; exit 1; }

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
cp -a .next/standalone/. "$STAGE/"
# Standalone тащит в трассировке весь data/ и public/ (сотни мегабайт). Копируем только нужное ниже.
rm -rf "$STAGE/data" "$STAGE/public" "$STAGE/seed-data"
mkdir -p "$STAGE/.next" "$STAGE/public"
cp -a .next/static "$STAGE/.next/static"
cp -a public/. "$STAGE/public/"
# ЛаВояж/combined: фото теплоходов Infoflot не нужны (фото ЛаВояжа идут с lavoyage.ru);
# две картинки для блока «О нас» докопируются на сервере из прошлого релиза.
if [ "$SOURCE" != "infoflot" ]; then
  rm -rf "$STAGE/public/assets/ships"
fi
# Каталог из сборки - запасной (seed): свежий лежит в /var/lib/site-cruise/lightspeed и подхватывается сам.
mv "$STAGE/public/assets/data" "$STAGE/seed-data"
# Для обновлятора каталога (cruise-refresh.timer): скрипты, ядро lightspeed и текущие данные.
mkdir -p "$STAGE/lib" "$STAGE/data"
cp -a scripts "$STAGE/scripts"
cp -a lib/lightspeed "$STAGE/lib/lightspeed"
cp data/cruises.json "$STAGE/data/cruises.json"
# ЛаВояж/combined: карточки круизов лежат чанками в data/lavoyage/details (128 файлов).
if [ "$SOURCE" != "infoflot" ] && [ -d data/lavoyage/details ] && [ "${SKIP_DETAILS_UPLOAD:-0}" != "1" ]; then
  mkdir -p "$STAGE/data/lavoyage"
  cp -a data/lavoyage/details "$STAGE/data/lavoyage/details"
fi

STAMP="$(date +%Y%m%d-%H%M%S)"
tar -czf - -C "$STAGE" . | ssh "$HOST" "mkdir -p /var/www/site-cruise/releases/$STAMP && tar -xzf - -C /var/www/site-cruise/releases/$STAMP --no-same-owner"
ssh "$HOST" "SOURCE='$SOURCE' STAMP='$STAMP' bash -s" <<'REMOTE'
set -euo pipefail
cd /var/www/site-cruise
PREV=$(readlink current || true)
if [ "$SOURCE" = "lavoyage" ] || [ "$SOURCE" = "combined" ]; then
  mkdir -p /var/lib/site-cruise/lavoyage/details /var/lib/site-cruise/lightspeed-lavoyage
  if [ -d releases/$STAMP/data/lavoyage/details ]; then
    cp -a releases/$STAMP/data/lavoyage/details/. /var/lib/site-cruise/lavoyage/details/
  fi
  chown -R www-data:www-data /var/lib/site-cruise/lavoyage /var/lib/site-cruise/lightspeed-lavoyage
  if [ -n "$PREV" ] && [ -d "$PREV/public/assets/ships" ]; then
    mkdir -p releases/$STAMP/public/assets/ships
    cp -a "$PREV/public/assets/ships/." releases/$STAMP/public/assets/ships/
  fi
  mkdir -p /etc/systemd/system/site-cruise.service.d
  cat > /etc/systemd/system/site-cruise.service.d/10-lavoyage.conf <<EOF
[Service]
Environment=CRUISE_SOURCE=$SOURCE
Environment=LAVOYAGE_DETAILS_FILE=/var/lib/site-cruise/lavoyage/details.json
Environment=LIGHTSPEED_DIR=/var/lib/site-cruise/lightspeed-lavoyage
EOF
  systemctl daemon-reload
  # Автообновлятор каталога тянет Infoflot и не должен перетирать витрину ЛаВояж.
  systemctl disable --now cruise-refresh.timer 2>/dev/null || true
fi
chown -R www-data:www-data releases/$STAMP
ln -sfn releases/$STAMP current.new && mv -T current.new current
systemctl restart site-cruise
ok=0
for _ in $(seq 1 30); do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3006/api/health)" = 200 ] && { ok=1; break; }
  sleep 1
done
if [ "$ok" != 1 ]; then
  echo "сайт не ответил 200, откат на $PREV"
  [ -n "$PREV" ] && { ln -sfn "$PREV" current.new && mv -T current.new current && systemctl restart site-cruise; }
  exit 1
fi
echo "релиз $STAMP выложен"
# Прогрев кэша фото и страниц в фоне: после выкладки кэш оптимизатора пуст, а первый заход иначе ждёт сжатия на слабом сервере.
(cd current && nohup node scripts/warm.mjs http://127.0.0.1:3006 >/var/log/site-cruise-warm.log 2>&1 &) || true
REMOTE
