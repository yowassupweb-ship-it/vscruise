#!/usr/bin/env node
/* Догрузка недостающих диапазонов каталога ЛаВояж к уже сохранённому
   data/lavoyage/details.json. Использует сортировку по цене (у публичного API
   пагинация по датам с сортировкой по дате иногда отдаёт пустые страницы) и
   проверяет, что собрано ровно столько записей, сколько заявил total; при
   расхождении диапазон режется по датам. */

import { readFile, writeFile, rename } from 'node:fs/promises';
import { apiGet, normalize, parseId, addDay, midDate } from './fetch.mjs';

const DETAILS = process.env.LAVOYAGE_DETAILS_FILE || 'data/lavoyage/details.json';
const OUT = process.env.LAVOYAGE_OUT_DIR || 'data/lavoyage';
const LIMIT = 50;
const SORTS = ['price', 'duration', 'date'];

const stats = { requests: 0, pages: 0, warnings: [] };

function normalizeRaw(rows, type) {
  const out = [];
  for (const r of rows) {
    const id = parseId(r.url);
    if (!id) continue;
    out.push({ ...r, __id: id, type });
  }
  return out;
}

async function getPage(type, from, to, page, sort = 'price', limit = LIMIT) {
  stats.requests++;
  const data = await apiGet('/cruises', { type, date_from: from, date_to: to, limit, page, sort, included: 1 });
  if (data?.error) throw new Error(`API ${data.error}: ${data.message || ''}`);
  stats.pages++;
  return data;
}

async function collectRange(type, from, to) {
  const first = await getPage(type, from, to, 1, 'price');
  let total = Number(first?.total) || 0;
  if (!total) {
    /* Проверяем limit=1: если там есть записи, значит пустой ответ — сбой пагинации. */
    const probe = await getPage(type, from, to, 1, 'price', 1);
    const pt = Number(probe?.total) || 0;
    if (!pt) return [];
    if (from < to) {
      const mid = midDate(from, to);
      const a = await collectRange(type, from, mid);
      const b = await collectRange(type, addDay(mid), to);
      return [...a, ...b];
    }
    total = pt;
  }
  if (total > 2500 && from < to) {
    const mid = midDate(from, to);
    const a = await collectRange(type, from, mid);
    const b = await collectRange(type, addDay(mid), to);
    return [...a, ...b];
  }
  const pages = Math.min(50, Math.ceil(total / LIMIT));
  const rows = [...(first?.cruises || [])];
  let next = 2;
  const workers = Array.from({ length: Math.min(3, Math.max(1, pages - 1)) }, async () => {
    while (next <= pages) {
      const page = next++;
      const data = await getPage(type, from, to, page, 'price');
      rows.push(...(data?.cruises || []));
    }
  });
  await Promise.all(workers);
  const uniq = new Map(rows.map((r) => [parseId(r.url) || r.url, r]));
  if (uniq.size < total) {
    if (from < to) {
      const mid = midDate(from, to);
      const a = await collectRange(type, from, mid);
      const b = await collectRange(type, addDay(mid), to);
      return [...a, ...b];
    }
    /* Один день и не все страницы: пробуем другие сортировки и объединяем. */
    for (const sort of SORTS) {
      for (let page = 1; page <= pages; page++) {
        const data = await getPage(type, from, to, page, sort);
        for (const r of data?.cruises || []) uniq.set(parseId(r.url) || r.url, r);
      }
      if (uniq.size >= total) break;
    }
    if (uniq.size < total) stats.warnings.push(`${type} ${from}..${to}: ${uniq.size}/${total}`);
  }
  return [...uniq.values()];
}

const RANGES = [
  ['river', '2027-10-03', '2028-01-01'], // один недобранный диапазон прошлой загрузки
  ['sea', '2026-01-01', '2026-12-31'],
  ['sea', '2027-01-01', '2027-12-31'],
  ['sea', '2028-01-01', '2028-01-01'],
];

const rawText = await readFile(DETAILS, 'utf8');
const details = JSON.parse(rawText);
const before = Object.keys(details).length;
const beforeTypes = { sea: 0, river: 0 };
for (const r of Object.values(details)) beforeTypes[r.type === 'sea' ? 'sea' : 'river']++;
console.error(`было: ${before} (sea ${beforeTypes.sea}, river ${beforeTypes.river})`);

let added = 0;
for (const [type, from, to] of RANGES) {
  console.error(`догружаем ${type} ${from}..${to}...`);
  const rows = await collectRange(type, from, to);
  const raw = normalizeRaw(rows, type);
  let fresh = 0;
  for (const r of raw) {
    if (details[String(r.__id)]) continue;
    details[String(r.__id)] = r;
    fresh++;
  }
  added += fresh;
  console.error(`  получено ${raw.length}, новых ${fresh}, запросов ${stats.requests}, страниц ${stats.pages}`);
}

const afterTypes = { sea: 0, river: 0 };
const cruises = [];
for (const [id, raw] of Object.entries(details)) {
  const type = raw.type === 'sea' ? 'sea' : 'river';
  const n = normalize(raw, type);
  if (!n || !n.start || !(n.price > 0)) continue;
  cruises.push(n);
  afterTypes[type]++;
}
await writeFile(`${DETAILS}.tmp`, JSON.stringify(details));
await rename(`${DETAILS}.tmp`, DETAILS);
await writeFile(`${OUT}/cruises.json.tmp`, JSON.stringify({ fetchedAt: new Date().toISOString(), source: 'lavoyage', cruises }));
await rename(`${OUT}/cruises.json.tmp`, `${OUT}/cruises.json`);
console.log(`добавлено ${added}; всего в details ${Object.keys(details).length}, в каталоге ${cruises.length} (sea ${afterTypes.sea}, river ${afterTypes.river}); запросов ${stats.requests}`);
if (stats.warnings.length) console.log('предупреждения:\n' + stats.warnings.join('\n'));
