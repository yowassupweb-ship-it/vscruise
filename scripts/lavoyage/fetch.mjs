#!/usr/bin/env node
/* Загрузка каталога ЛаВояж (lavoyage.ru) через публичный API /ai/api/v1.
   API отдаёт максимум 50 страниц × 50 = 2500 записей на запрос-выборку; запросы
   только по датам у публичного API иногда возвращают пустой первый ответ, поэтому
   режем каталог по компаниям, а крупные компании (>2500) — ещё и по датам.
   Ключ X-Agent-Key не обязателен (без него 30 запросов/мин, с ним 120).
   Выход:
     data/lavoyage/cruises.json   — нормализованный каталог для lightspeed
     data/lavoyage/details.json   — сырые карточки по id для страницы круиза */

import { writeFile, mkdir, rename } from 'node:fs/promises';
import { countryFromPort, cleanCityName } from '../../lib/countries.mjs';

const API_BASE = 'https://lavoyage.ru/ai/api/v1';
const KEY = (process.env.LAVOYAGE_API_KEY || '').trim();
const RPM = Number(process.env.LAVOYAGE_RPM || (KEY ? 108 : 28));
const OUT_DIR = process.env.LAVOYAGE_OUT_DIR || 'data/lavoyage';
const RANGE_FROM = process.env.LAVOYAGE_DATE_FROM || '2026-01-01';
const RANGE_TO = process.env.LAVOYAGE_DATE_TO || '2029-12-31';
const MAX_PAGES = 50;
const PAGE_LIMIT = 50;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let nextSlot = 0;
async function throttle() {
  const now = Date.now();
  const wait = Math.max(0, nextSlot - now);
  nextSlot = Math.max(now, nextSlot) + 60_000 / RPM;
  if (wait > 0) await sleep(wait);
}

let requests = 0;
async function apiGet(path, params, tries = 5) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v != null && v !== '') q.set(k, String(v));
  const url = `${API_BASE}${path}?${q}`;
  for (let attempt = 0; attempt < tries; attempt++) {
    await throttle();
    requests++;
    try {
      const headers = { 'User-Agent': 'vs-cruise-lavoyage/1.0', Accept: 'application/json' };
      if (KEY) headers['X-Agent-Key'] = KEY;
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(60_000) });
      if (res.ok) return await res.json();
      const text = (await res.text().catch(() => '')).slice(0, 200);
      if (res.status !== 429 && res.status < 500) throw new Error(`HTTP ${res.status} ${text}`);
    } catch (e) {
      if (attempt === tries - 1) throw new Error(`${url} — ${e?.message || e}`);
    }
    await sleep(1500 * 2 ** attempt);
  }
}

function addDay(iso, n = 1) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
function midDate(from, to) {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return new Date(a + Math.floor((b - a) / 2 / 86_400_000) * 86_400_000).toISOString().slice(0, 10);
}

function hashId(value) {
  let h = 2166136261;
  for (const ch of String(value)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 2147483647 || 1;
}

const parseId = (url) => {
  try {
    const m = new URL(url).pathname.match(/-(\d+)\/?$/);
    return m ? Number(m[1]) : null;
  } catch {
    return null;
  }
};

const isSeaDay = (p) => /^в\s+море$/iu.test(String(p || '').trim());
const cleanCity = (port) => cleanCityName(port);
const cleanRegion = (region) => {
  let s = String(region || '').trim();
  s = s.replace(/^Круизы\s+/iu, '');
  const m = s.match(/(?:^|\s)по\s+(.+)$/iu);
  if (m) return `по ${m[1].trim()}`;
  return s || 'Другие';
};

function buildRoute(raw) {
  const seq = [];
  for (const row of raw.route || []) {
    const p = String(row?.port || '').trim();
    if (!p || isSeaDay(p)) continue;
    if (!seq.length || seq[seq.length - 1] !== p) seq.push(p);
  }
  const ports = Array.isArray(raw.ports) && raw.ports.length ? [...raw.ports] : [...seq];
  if (seq.length && seq[seq.length - 1] === seq[0] && ports.length && ports[ports.length - 1] !== ports[0]) ports.push(ports[0]);
  const route = ports.join(' – ');
  if (route) return route;
  return String(raw.title || '').trim() || 'Круиз';
}

function normalize(raw, type) {
  const id = parseId(raw.url);
  if (!id) return null;
  const sea = type === 'sea';
  const ports = Array.isArray(raw.ports) ? raw.ports.map((p) => String(p || '').trim()).filter(Boolean) : [];
  const firstPort = ports[0] || String(raw.route?.find((r) => r?.port && !isSeaDay(r.port))?.port || '').trim();
  const city = cleanCity(firstPort) || firstPort;
  const cityCountry = countryFromPort(firstPort);
  const region = cleanRegion(raw.region);
  const cabins = Array.isArray(raw.cabins) ? raw.cabins : [];
  const availableCabins = cabins.filter((c) => c && c.available).length;
  const price = Math.round(Number(raw.price_from_rub_estimate) || 0);
  const shipName = String(raw.ship || raw.company || '').trim();
  const company = String(raw.company || '').trim();
  const promotions = [...new Set((raw.promotions || []).map((p) => String(p || '').trim()).filter(Boolean))]
    .map((title) => ({ id: hashId(`promo:${title}`), title, conditions: '' }));
  return {
    sea,
    id,
    code: String(raw.title || id),
    start: raw.departure_date,
    startTime: raw.route?.[0]?.departure || raw.route?.[0]?.arrival || '',
    days: Number(raw.nights || 0) + 1,
    nights: Number(raw.nights || 0),
    route: buildRoute(raw),
    title: null,
    price,
    discount: 0,
    freeCabins: cabins.length ? availableCabins : 1,
    hasFreeSingle: false,
    cityId: hashId(`city:${cityCountry}:${city}`),
    city,
    cityCountry,
    ship: shipName ? { id: hashId(`ship:${company}|${shipName}`), name: shipName, stars: 0, operator: company } : null,
    rivers: region ? [{ id: hashId(`region:${region}`), name: region }] : [],
    points: ports.map((name) => ({ id: hashId(`port:${name}`), name })),
    promotions,
    photo: raw.image || null,
    weekend: false,
    rawType: type,
  };
}

async function fetchLeaf(type, company, from, to, out, stats) {
  const base = { type, company, date_from: from, date_to: to, included: 1 };
  const first = await apiGet('/cruises', { ...base, limit: PAGE_LIMIT, page: 1 });
  if (first?.error) throw new Error(`API ${first.error}: ${first.message || ''}`);
  const total = Number(first?.total) || 0;
  if (!total) return 0;
  if (total > 2500) {
    if (from < to) {
      const mid = midDate(from, to);
      const a = await collect(type, company, from, mid, out, stats);
      const b = await collect(type, company, addDay(mid), to, out, stats);
      return a + b;
    }
    // один день и больше 2500 — берём максимум, что отдаёт API
  }
  const pages = Math.min(MAX_PAGES, Math.ceil(total / PAGE_LIMIT));
  const rows = [...(first.cruises || [])];
  stats.pages += 1;
  let next = 2;
  const workers = Array.from({ length: Math.min(3, Math.max(1, pages - 1)) }, async () => {
    while (next <= pages) {
      const page = next++;
      const data = await apiGet('/cruises', { ...base, limit: PAGE_LIMIT, page });
      if (data?.error) throw new Error(`API ${data.error}: ${data.message || ''}`);
      rows.push(...(data.cruises || []));
      stats.pages += 1;
    }
  });
  await Promise.all(workers);
  /* Если страницы вернулись не все (у публичного API бывают пустые ответы),
     пробуем ещё раз с limit=20, а если диапазон не один день — режем его. */
  let allRows = rows;
  if (rows.length < total && from < to) {
    stats.retries += 1;
    const mid = midDate(from, to);
    const out2 = [];
    const a = await collect(type, company, from, mid, out2, stats);
    const b = await collect(type, company, addDay(mid), to, out2, stats);
    if (a + b >= rows.length) allRows = out2;
  } else if (rows.length < total) {
    stats.warnings.push(`${type}/${company} ${from}..${to}: получено ${rows.length} из ${total}`);
  }
  out.push(...allRows.map((r) => ({ ...r, __type: type })));
  if (stats.pages % 20 === 0) process.stderr.write(`\rстраниц: ${stats.pages}, запросов: ${requests}   `);
  return allRows.length;
}

async function collect(type, company, from, to, out, stats) {
  return fetchLeaf(type, company, from, to, out, stats);
}

async function main() {
  console.error(`ЛаВояж API: ${RPM} запросов/мин${KEY ? ' (с ключом)' : ' (без ключа)'}`);
  const all = [];
  const stats = { pages: 0, retries: 0, warnings: [] };
  for (const type of ['sea', 'river']) {
    const dict = await apiGet('/dictionaries', { kind: 'company', type });
    const companies = (dict?.items || []).map((x) => String(x.name || '').trim()).filter(Boolean);
    console.error(`\n${type}: компаний ${companies.length}`);
    for (const company of companies) {
      const before = all.length;
      const got = await collect(type, company, RANGE_FROM, RANGE_TO, all, stats);
      console.error(`  ${type} / ${company}: ${got}`);
      if (!got) process.stderr.write(`\r${type} / ${company}: пусто (${all.length - before})\n`);
    }
  }
  const byId = new Map();
  const details = {};
  let dup = 0;
  for (const raw of all) {
    const type = raw.__type;
    const id = parseId(raw.url);
    if (!id) continue;
    const n = normalize(raw, type);
    if (!n || !n.start || !(n.price > 0)) continue;
    if (byId.has(id)) { dup++; continue; }
    byId.set(id, n);
    details[id] = { ...raw, __id: id, type };
    delete details[id].__type;
  }
  const cruises = [...byId.values()];
  if (!cruises.length) throw new Error('пустой каталог — публиковать нельзя');
  await mkdir(OUT_DIR, { recursive: true });
  const save = async (name, data) => {
    const tmp = `${OUT_DIR}/${name}.tmp.${process.pid}`;
    await writeFile(tmp, data);
    await rename(tmp, `${OUT_DIR}/${name}`);
  };
  await save('details.json', JSON.stringify(details));
  await save('cruises.json', JSON.stringify({ fetchedAt: new Date().toISOString(), source: 'lavoyage', from: RANGE_FROM, to: RANGE_TO, cruises }));
  console.log(`\nготово: получено ${all.length}, уникальных ${cruises.length}, дублей ${dup}, запросов ${requests}, повторов ${stats.retries}`);
  if (stats.warnings.length) console.log('предупреждения:\n' + stats.warnings.join('\n'));
}

export { apiGet, normalize, parseId, addDay, midDate };

if (process.argv[1]?.endsWith('fetch.mjs')) {
  main().catch((e) => { console.error('\nОШИБКА:', e?.message || e); process.exit(1); });
}
