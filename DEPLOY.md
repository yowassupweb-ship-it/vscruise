# Деплой: локальная разработка → свежий VPS (Docker)

Стек: Next 16 (App Router), React 19, TypeScript, Node ≥ 22. Данные — Infoflot API; каталог и фото теплоходов собираются
скриптами из `scripts/` в `public/assets/data` и `public/assets/ships`. Сайт читает их с диска. Без Vercel и systemd.

## 0. Переменные окружения

См. `.env.example`. Обязательна только `INFOFLOT_KEY`.

| Переменная | Зачем |
|---|---|
| `INFOFLOT_KEY` | ключ Infoflot API (только сервер, в браузер не попадает) |
| `NEXT_PUBLIC_SITE_URL` | боевой адрес: canonical, sitemap, Open Graph |
| `SEO_INDEXING_ENABLED` | `true` откроет сайт поисковикам; по умолчанию закрыт (noindex + robots Disallow) |
| `LEADS_WEBHOOK_URL` | необязательно: куда дополнительно слать заявки (POST JSON). Заявки всегда пишутся в `data/leads.jsonl` |
| `MOIDOKUMENTI_API_URL` | CRM «МоиДокументы-Туризм»: корень аккаунта, `https://vs-travel.moidokumenti.ru` |
| `MOIDOKUMENTI_API_KEY` | ключ доступа к API МоихДокументов (ЛК → Интеграции → API) |
| `MOIDOKUMENTI_SOURCE` | необязательно: подпись формы в комментарии обращения |
| `MOIDOKUMENTI_TAGS` | необязательно: тег потенциального туриста, по умолчанию «заявка с круиза» |
| `MOIDOKUMENTI_ADVERT_ID` | необязательно: рекламный источник, по умолчанию 4 («Интернет-реклама») |
| `MOIDOKUMENTI_STAGE_ID` | необязательно: этап обращения, по умолчанию 1 («Новое обращение») |
| `MOIDOKUMENTI_MANAGER_ID` | необязательно: ответственный менеджер; пусто — CRM распределит сама |
| `MOIDOKUMENTI_OFFICE_ID` | необязательно: офис; пусто — по менеджеру/умолчанию |
| `SHAR_LEADS_URL` | приём заявок Шара, по умолчанию `https://vokrug-sveta.shar-os.ru/api/integrations/leads` |
| `SHAR_API_KEY` | `SHAR_INTEGRATION_API_KEY` сервера Шара |
| `REFRESH_EVERY_MIN` | период обновления каталога в Docker, по умолчанию 360 |

## 1. Локально (основной режим разработки)

```bash
npm install
cp .env.example .env.local      # вписать INFOFLOT_KEY
npm run infoflot:fetch          # данные: 5–6 тыс. заездов, ~3 мин (4 запроса параллельно)
npm run infoflot:photos         # фото теплоходов в public/assets/ships (~26 МБ, уже скачанные пропускаются)
npm run lightspeed:build        # индекс и каталог
npm run dev                     # http://localhost:3006, перезагрузка при правках
```

Всё это делает и `npm run build` (через `prebuild`). Готовые сборки нужны только для тестового стенда, не для разработки.
Замер и сверка фильтров с перебором: `npm run lightspeed:bench`.

## 2. Тестовый стенд / VPS (Docker)

Нужны Docker и Docker Compose v2. Проверено ли это на «чистом» сервере, см. чек-лист ниже: на машине разработки Docker нет.

```bash
git clone <repo> vs-cruise && cd vs-cruise
cp .env.example .env            # INFOFLOT_KEY, NEXT_PUBLIC_SITE_URL, при желании LEADS_WEBHOOK_URL
docker compose up -d --build
docker compose logs -f
```

Что поднимается (`docker-compose.yml`):

- `app` — Next standalone на порту 3006, читает каталог из тома `lightspeed` (только чтение), пишет заявки в том `leads`;
- `refresher` — тот же образ, цикл «скачать из Infoflot → собрать lightspeed» раз в `REFRESH_EVERY_MIN` минут.
  При сбое прежний каталог остаётся, при усыхании больше чем вдвое — не публикуется.

В образ вшиты каталог и фото теплоходов (скачиваются на сборке); пока том пуст, приложение отдаёт вшитый каталог.
Ключ передаётся как build-secret и в слои образа не попадает. Новые теплоходы получают фото при следующей пересборке
образа, до тех пор показывается фото с Infoflot.

### Свежий VPS: первичная настройка

```bash
# Ubuntu 24.04, под root; замените <user>
adduser <user> && usermod -aG sudo <user>
apt update && apt install -y ca-certificates curl git ufw
curl -fsSL https://get.docker.com | sh && usermod -aG docker <user>
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw enable
```

### Reverse proxy и HTTPS

Caddy (`Caddyfile`), сертификат получит сам; DNS-запись A домена должна указывать на сервер:

```
cruise.vs-travel.ru {
    reverse_proxy 127.0.0.1:3006
}
```

Приложению нужен `X-Forwarded-For` (лимит заявок по адресу — 5 за 10 минут): Caddy передаёт его сам, в nginx добавьте
`proxy_set_header X-Forwarded-For $remote_addr;`. Порт 3006 наружу не открывайте (ufw выше его не открывает);
чтобы слушать только localhost, в `docker-compose.yml` задайте `"127.0.0.1:3006:3006"`.

### Обновление, откат, проверка

```bash
git pull && docker compose up -d --build      # новая версия
docker compose logs --tail=100 refresher      # когда каталог обновлялся в последний раз
curl -s localhost:3006/api/health             # {"ok":true}
curl -s localhost:3006/assets/data/lightspeed-latest.json   # generated — время сборки каталога
docker tag vs-cruise:latest vs-cruise:prev    # перед пересборкой: чтобы откатиться
```

Заявки: `docker compose exec app cat /app/data/leads.jsonl`. Статусы доставки в CRM и Шар — `data/status/<id>.json`
(рядом с `leads.jsonl`, в systemd это `/var/lib/site-cruise/leads/status`). Неушедшее досылается следующей заявкой,
в пределах суток; повтор в Шар безопасен, он узнаёт заявку по `id`.

## 3. Открытие для поисковиков (делает владелец)

1. `SEO_INDEXING_ENABLED=true` и боевой `NEXT_PUBLIC_SITE_URL`, `docker compose up -d --build`.
2. Проверить `https://<домен>/robots.txt` (`Allow: /` и `Sitemap:`) и `/sitemap.xml`.
3. Добавить сайт в Яндекс Вебмастер и Google Search Console, отправить sitemap.
4. 301 со старых адресов: `/tour-cruise?id=N` → `/kruiz/N` уже настроен в приложении.

Карта сайта использует тот же порог, что и метатеги посадочных. Сборка каталога сохраняет даты изменения карточек в `seo-state.json` рядом с указателем Lightspeed. Не удаляйте этот файл при обновлении тома.

Редакционные тексты можно задать в `landing-seo.json` в каталоге `CRUISE_CONTENT_DIR` (по умолчанию `data`). В `landings` ключ — путь посадочной, поля — `lead`, `heading`, `intro`, `meta` и подтверждённый `demand`. Для посадочных из данных можно настроить `minDepartures` и `minDemand`. Исключение по спросу работает только при наличии редакционного текста и хотя бы одного заезда.

Для IndexNow задайте `CRUISE_INDEXNOW_KEY` приложению и обновлятору на индексируемом HTTPS-домене. Ключ публикуется по адресу `/indexnow-key.txt`, а обновлятор отправляет изменения только после переключения указателя каталога. Первый запуск создаёт исходный снимок.

## 4. Чек-лист перед боевым запуском

- [ ] Контакты и офис (818 или 515) подтверждены владельцем
- [ ] Заявки доходят менеджерам: `MOIDOKUMENTI_*` и `SHAR_*` заполнены, проверка `node -e` / тестовая заявка прошли
- [ ] Политика конфиденциальности открывается по ссылке из `lib/site.ts`
- [ ] `docker compose up -d --build` проверен на сервере (на машине разработки Docker не установлен)
- [ ] Мобильная версия и Lighthouse проверены
- [ ] Включена индексация
