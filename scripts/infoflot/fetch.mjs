// Загрузка речных круизов из Infoflot API в нормализованный data/cruises.json.
// Замена enrichDemo: даты, длительность, цена и свободные каюты — настоящие.
// Запуск: INFOFLOT_KEY=... node scripts/infoflot/fetch.mjs [--type=riverAsOnMainSite] [--limit=100]
// Лимит API — 15 запросов/с; идём последовательно с паузой.
import { writeFile, mkdir, readFile, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { DomUtils, parseDocument } from 'htmlparser2';
import { cleanTitle } from '../../lib/lightspeed/catalog.mjs';

const BASE = 'https://restapi.infoflot.com';
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;

async function loadKey() {
  if (process.env.INFOFLOT_KEY) return process.env.INFOFLOT_KEY;
  if (existsSync('.env.local')) {
    const m = (await readFile('.env.local', 'utf8')).match(/^INFOFLOT_KEY=(.+)$/m);
    if (m) return m[1].trim();
  }
  throw new Error('Нет INFOFLOT_KEY (env или .env.local)');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(path, query, key, tries = 4) {
  const url = `${BASE}${path}?${new URLSearchParams(query)}`;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'x-api-key': key }, signal: AbortSignal.timeout(90_000) });
      if (res.ok) return await res.json();
      if (res.status !== 429 && res.status < 500) throw new Error(`${res.status} ${url}`);
    } catch (e) {
      if (i === tries - 1) throw e;
    }
    await sleep(1000 * 2 ** i);
  }
}

// Только поля, нужные поиску, выдаче и карточке. HTML и SVG не тащим: подробности берём из /cruises/{id}.
export function normalize(c, sea = false, promotions = new Map()) {
  return {
    sea,
    id: c.id,
    code: c.name,
    start: c.dateStart?.slice(0, 10),
    startTime: c.dateStart?.slice(11, 16),
    end: c.dateEnd?.slice(0, 10),
    days: c.days,
    nights: c.nights,
    route: c.routeShort || c.route,
    title: cleanTitle(c.beautifulName),
    price: Math.round(c.minPriceRub ?? c.min_price_rur ?? 0),
    bonus: c.prices?.infoflotBonus ?? null,
    discount: c.maxDiscount ?? null,
    promotions: (c.sug ?? []).flatMap(({ id }) => promotions.has(id) ? [promotions.get(id)] : []),
    freeCabins: c.freeCabins ?? 0,
    hasFreeSingle: !!c.hasFreeSingle,
    cityId: c.startCity,
    city: c.startCityName,
    ship: c.ship && { id: c.ship.id, name: c.ship.name, stars: c.ship.stars, operator: c.ship.operatorBrandName || c.ship.operatorName },
    rivers: (c.rivers ?? []).map((r) => ({ id: r.id, name: r.name })),
    points: (c.pointsInRoute ?? []).map((p) => ({ id: p.id, name: p.name })),
    photo: c.photo?.filename ?? c.ship?.photo?.filename ?? null,
    weekend: !!c.weekend,
  };
}

function offerText(html) {
  const doc = parseDocument(String(html ?? '').replace(/<br\b[^>]*>|<\/(?:p|div|li|tr)>/gi, '\n'));
  return DomUtils.textContent(doc).split('\n').map((line) => line.replace(/\s+/gu, ' ').trim()).filter(Boolean).join('\n');
}

async function loadPromotions(key) {
  const [offers, types] = await Promise.all([get('/suggestions', {}, key), get('/suggestion-types', {}, key)]);
  // Группа 1 в справочнике Infoflot — общие акции. Бонусная программа и агентская комиссия не являются акциями рейса.
  const promotionTypes = new Set((types.data ?? types).filter((type) => type.category === 1 && ![2, 39].includes(type.sugtype_id)).map((type) => type.sugtype_id));
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' }).format();
  const date = (value) => value?.startsWith('1970-01-01') ? undefined : value?.slice(0, 10);
  const promotions = new Map();
  for (const offer of offers.data) {
    if (!promotionTypes.has(offer.type2_id)) continue;
    const from = date(offer.timeStart);
    const until = date(offer.timeEnd);
    if ((from && from > today) || (until && until < today)) continue;
    const title = cleanTitle(offerText(offer.title));
    if (title) promotions.set(offer.id, { id: offer.id, title, conditions: offerText(offer.descr), until });
  }
  return promotions;
}

async function main() {
  const key = await loadKey();
  const promotions = await loadPromotions(key);
  const limit = Number(arg('limit', 100));
  const from = arg('from', new Date().toISOString().slice(0, 10));
  /* Речные (как на главном сайте Инфофлота) и морские (type=sea) - одним каталогом с признаком sea. */
  const TYPES = [
    { type: 'riverAsOnMainSite', sea: false },
    { type: 'sea', sea: true },
  ];
  const CONCURRENCY = Number(arg('concurrency', 4));
  const all = [];
  for (const { type, sea } of TYPES) {
    const q = { type, limit, currency: 1, sort: 'date', dateStartFrom: from };
    const first = await get('/cruises', { ...q, page: 1 }, key);
    const pages = first.pagination.pages.total;
    const total = first.pagination.records.total;
    const before = all.length;
    all.push(...first.data.map((c) => normalize(c, sea, promotions)));
    /* Страница речных весит ~10 МБ и отдаётся ~8 с: по 4 параллельно (лимит API 15 запросов/с) -
       полная загрузка около 2-3 минут вместо 9. */
    let next = 2;
    let done = 1;
    await Promise.all(
      Array.from({ length: CONCURRENCY }, async () => {
        while (next <= pages) {
          const page = next++;
          const d = await get('/cruises', { ...q, page }, key);
          all.push(...d.data.map((c) => normalize(c, sea, promotions)));
          process.stderr.write(`\r${type} ${++done}/${pages} (${all.length - before}/${total})`);
        }
      }),
    );
    process.stderr.write('\n');
  }
  const byId = new Map(all.map((c) => [c.id, c]));
  await mkdir('data', { recursive: true });
  /* Каталог усох больше чем вдвое - почти наверняка сбой API, а не распродажа: прежний файл оставляем. */
  const prev = await readFile('data/cruises.json', 'utf8').then((s) => JSON.parse(s).cruises.length, () => 0);
  if (prev && byId.size < prev * 0.5) throw new Error(`каталог усох: было ${prev}, стало ${byId.size}`);
  await writeFile('data/cruises.json.tmp', JSON.stringify({ fetchedAt: new Date().toISOString(), types: TYPES.map((t) => t.type), from, cruises: [...byId.values()] }));
  await rename('data/cruises.json.tmp', 'data/cruises.json');
  console.log(`saved ${byId.size} cruises`);
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('fetch.mjs')) main();
