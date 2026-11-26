#!/usr/bin/env bash
# Чистка релизов круизного сайта на сервере: остаются текущий (на него указывает current) и один предыдущий (для отката),
# всё остальное удаляется. Ставится в /usr/local/bin/site-cruise-cleanup, запускается сервисом при каждом старте
# (ExecStartPost) и раз в сутки таймером. Ничего, кроме каталогов в releases/, не трогает.
set -euo pipefail
ROOT=/var/www/site-cruise
cd "$ROOT"
[ -L current ] || { echo "current не найден, ничего не удаляю"; exit 0; }
CUR="$(basename "$(readlink -f current)")"
case "$CUR" in [0-9]*-[0-9]*) ;; *) echo "неожиданный current: $CUR, ничего не удаляю"; exit 0 ;; esac
PREV="$(ls -1t releases | grep -vx "$CUR" | head -n1 || true)"
for d in releases/*/; do
  name="$(basename "$d")"
  [ "$name" = "$CUR" ] && continue
  [ "$name" = "$PREV" ] && continue
  rm -rf -- "releases/$name"
  echo "удалён релиз $name"
done
echo "оставлено: текущий $CUR, предыдущий ${PREV:-нет}"
