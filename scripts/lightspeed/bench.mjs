// Смоук и замер каталога: сверка фильтров с прямым перебором + время запросов.
import { readFile } from 'node:fs/promises';
import { buildCatalog, createCatalog } from '../../lib/lightspeed/catalog.mjs';

const { cruises } = JSON.parse(await readFile('data/cruises.json', 'utf8'));
const rows = cruises.filter((c) => c.start && c.price > 0);
const { manifest, shards } = buildCatalog(rows);
const cat = createCatalog(JSON.parse(JSON.stringify(manifest)), Object.values(shards).map((s) => JSON.parse(JSON.stringify(s))));

const volga = manifest.dict.rivers.find((r) => /волга/i.test(r.name))?.id;
const q = { fromDay: '2027-05-01', toDay: '2027-06-30', daysMin: 5, daysMax: 9, priceMax: 120000, river: [volga], minFree: 2 };
const t0 = performance.now();
const res = cat.search({ ...q, limit: 5 });
const ms = performance.now() - t0;

const brute = rows.filter((c) =>
  c.start >= q.fromDay && c.start <= q.toDay && c.days >= q.daysMin && c.days <= q.daysMax &&
  c.price <= q.priceMax && c.freeCabins >= q.minFree && c.rivers.some((r) => r.id === volga)).length;

console.log({ total: cat.total, found: res.count, brute, ok: res.count === brute, ms: +ms.toFixed(2) });
console.log(res.items[0]);
let sum = 0;
for (let i = 0; i < 50; i++) { const t = performance.now(); cat.search({ ...q, limit: 20 }); sum += performance.now() - t; }
console.log('avg ms/запрос:', (sum / 50).toFixed(2));
