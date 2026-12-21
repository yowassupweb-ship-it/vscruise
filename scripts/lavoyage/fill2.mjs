#!/usr/bin/env node
/* Догрузка недостающих дат каталога ЛаВояж (в основном sea 2027) небольшими
   диапазонами <= 2500 записей, с сортировкой по цене. Каждый диапазон
   сохраняется в data/lavoyage/chunks/<name>.json; повторный запуск берёт
   готовые куски с диска. */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { apiGet, normalize, parseId, addDay, midDate } from './fetch.mjs';

const OUT = 'data/lavoyage';
const CHUNKS = `${OUT}/chunks`;
const DETAILS = `${OUT}/details.json`;
const LIMIT = 50;
const stats = { requests: 0, pages: 0, failures: [] };

async function page(type, from, to, pageNo, sort = 'price') {
  stats.requests++;
  const data = await apiGet('/cruises', { type, date_from: from, date_to: to, limit: LIMIT, page: pageNo, sort, included: 1 });
  if (data?.error) throw new Error(`API ${data.error}: ${data.message || ''}`);
  stats.pages++;
  return data;
}

async function fetchLeaf(type, from, to, name) {
  const file = `${CHUNKS}/${name}.json`;
  if (existsSync(file)) {
    const saved = JSON.parse(await readFile(file, 'utf8'));
    console.error(`  [cache] ${name}: ${saved.length}`);
    return saved;
  }
  const first = await page(type, from, to, 1);
  const total = Number(first?.total) || 0;
  if (!total) {
    await writeFile(file, '[]');
    console.error(`  ${name}: 0`);
    return [];
  }
  if (total > 2500) {
    console.error(`  ${name}: total ${total} > 2500 — режем`);
    const mid = midDate(from, to);
    const a = await fetchLeaf(type, from, mid, `${name}a`);
    const b = await fetchLeaf(type, addDay(mid), to, `${name}b`);
    const rows = [...a, ...b];
    await writeFile(file, JSON.stringify(rows));
    return rows;
  }
  const pages = Math.min(50, Math.ceil(total / LIMIT));
  const byId = new Map();
  for (const r of first?.cruises || []) byId.set(parseId(r.url) || r.url, r);
  let next = 2;
  const workers = Array.from({ length: Math.min(3, Math.max(1, pages - 1)) }, async () => {
    while (next <= pages) {
      const p = next++;
      const data = await page(type, from, to, p);
      for (const r of data?.cruises || []) byId.set(parseId(r.url) || r.url, r);
      if (!data?.cruises?.length) stats.failures.push(`${name} p${p}/${pages} пусто`);
      process.stderr.write(`\r${name} стр. ${stats.pages} (${byId.size}/${total})   `);
    }
  });
  await Promise.all(workers);
  let rows = [...byId.values()];
  if (rows.length < total) {
    /* Часть страниц не отдалась — пробуем другую сортировку и объединяем. */
    stats.failures.push(`${name}: ${rows.length}/${total} (повтор duration/date)`);
    for (const sort of ['duration', 'date']) {
      for (let p = 1; p <= pages && rows.length < total; p++) {
        const data = await page(type, from, to, p, sort);
        for (const r of data?.cruises || []) byId.set(parseId(r.url) || r.url, r);
      }
      rows = [...byId.values()];
      if (rows.length >= total) break;
    }
    if (rows.length < total) stats.failures.push(`${name}: ИТОГО ${rows.length}/${total}`);
  }
  await writeFile(file, JSON.stringify(rows));
  console.error(`\n  ${name}: ${rows.length}/${total} (стр. ${pages})`);
  return rows;
}

const RANGES = [
  ['sea', '2026-01-01', '2026-12-31', 'sea2026'],
  ['sea', '2027-01-01', '2027-03-31', 'sea2027q1'],
  ['sea', '2027-04-01', '2027-06-30', 'sea2027q2'],
  ['sea', '2027-07-01', '2027-08-15', 'sea2027jul1'],
  ['sea', '2027-08-16', '2027-09-30', 'sea2027sep'],
  ['sea', '2027-10-01', '2027-12-31', 'sea2027q4'],
  ['sea', '2028-01-01', '2028-01-01', 'sea20280101'],
  ['river', '2027-10-03', '2028-01-01', 'river2027q4'],
];

await mkdir(CHUNKS, { recursive: true });
let allNew = [];
for (const [type, from, to, name] of RANGES) {
  console.error(`\n=== ${name}: ${type} ${from}..${to}`);
  const rows = await fetchLeaf(type, from, to, name);
  allNew.push(...rows.map((r) => ({ ...r, __type: type })));
}

const details = JSON.parse(await readFile(DETAILS, 'utf8'));
const before = Object.keys(details).length;
let added = 0;
for (const raw of allNew) {
  const id = parseId(raw.url);
  if (!id || details[String(id)]) continue;
  details[String(id)] = { ...raw, __id: id, type: raw.__type };
  delete details[String(id)].__type;
  added++;
}
const cruises = [];
for (const raw of Object.values(details)) {
  const type = raw.type === 'sea' ? 'sea' : 'river';
  const c = normalize(raw, type);
  if (!c || !c.start || !(c.price > 0)) continue;
  cruises.push(c);
}
await writeFile(`${DETAILS}.tmp`, JSON.stringify(details));
await writeFile(`${OUT}/cruises.json.tmp`, JSON.stringify({ fetchedAt: new Date().toISOString(), source: 'lavoyage', cruises }));
const { rename } = await import('node:fs/promises');
await rename(`${DETAILS}.tmp`, DETAILS);
await rename(`${OUT}/cruises.json.tmp`, `${OUT}/cruises.json`);
console.log(`\nготово: было ${before}, добавлено ${added}, всего ${Object.keys(details).length}; каталог ${cruises.length}; запросов ${stats.requests}`);
if (stats.failures.length) console.log('проблемы:\n' + stats.failures.join('\n'));
