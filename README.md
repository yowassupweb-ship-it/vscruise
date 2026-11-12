# Круизный сайт «Вокруг света» (vs-cruise)

Новая версия cruise.vs-travel.ru: каталог речных круизов, поиск lightspeed, SEO по стратегии корпсайта (vscorp).
Данные — Infoflot API. Стек: Next 16, React 19, TypeScript, Docker. Всё разрабатывается локально (`npm run dev`), затем выкатывается на свежий VPS в Docker (см. [DEPLOY.md](DEPLOY.md)).

## Быстрый старт

```bash
npm install
cp .env.example .env.local     # INFOFLOT_KEY
npm run build && npm run dev   # http://localhost:3006
```

## Как устроено

```
scripts/infoflot/fetch.mjs     Infoflot API → data/cruises.json (5–6 тыс. заездов, 4 запроса параллельно, ~3 мин)
scripts/lightspeed/build.mjs   data/cruises.json → public/assets/data: индекс подсказок + каталог по кварталам
scripts/prebuild.mjs           перед next build: свежие данные + lightspeed
scripts/refresh.mjs            Docker: то же по расписанию (вместо systemd timer)
lib/lightspeed/                core.mjs — подсказки (префиксный индекс), catalog.mjs — колоночный каталог и фасеты
lib/cruises/                   server (каталог в памяти), landings (посадочные), filters (URL ⇄ фильтры), api (детали круиза)
components/cruise/             карточка, выдача, поиск на главной, форма заявки
app/                           страницы: /, /kruizy[/slug], /teplohody, /teplohod/[slug], /kruiz/[id], /guide, /about, /contacts
```

Принципы:

- Сервер отдаёт первую страницу выдачи (SEO, ссылки), браузер после загрузки каталога фильтрует сам, без сети.
- Адрес посадочной чистый, пресет внутри; параметры — уточнения, canonical чистый. Посадочная индексируется
  при ≥ 5 заездов (`MIN_INDEXABLE`), иначе `noindex` и нет в sitemap.
- Детали круиза (программа, каюты, цены) — живой запрос в Infoflot с кэшем 10 минут.
- Сайт закрыт от индексации, пока не задан `SEO_INDEXING_ENABLED=true`.
- Никаких сдвигов элементов при наведении; обращение к клиенту — повелительное наклонение (правила компании).

## План

Сделано: каркас на токенах корпсайта, данные Infoflot, lightspeed v2, выдача и посадочные, карточка круиза,
заявка, sitemap/robots/JSON-LD, Docker и инструкции деплоя.

Дальше (по приоритету):

1. Визуальная проверка в браузере владельца и мобильная версия.
2. Подтвердить контакты/офис; настроить `LEADS_WEBHOOK_URL` (Шар) вместо файла заявок.
3. Первый деплой на VPS (Docker + Caddy), проверка на тестовом стенде.
4. Lighthouse 100 по всем категориям; отзывы (только настоящие, без разметки до замены демо-текстов).
5. Календарь дат и «гибкие даты» в поиске, как на старом сайте; фильтр по порту.
6. Перенос на VPS в Docker, домен, открытие индексации.
