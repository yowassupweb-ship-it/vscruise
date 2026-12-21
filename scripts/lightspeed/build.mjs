#!/usr/bin/env node
/* LIGHTSPEED (круизы) — сборка индекса подсказок и колоночного каталога из data/cruises.json.
   Вход делает scripts/infoflot/fetch.mjs. Выход — public/assets/data:
     lightspeed-<sha>.json            индекс подсказок (города, теплоходы, реки, порты)
     catalog-<sha>.json               манифест: словари и список шардов
     catalog-<sha>-<квартал>.json     шарды (+ .gz)
     lightspeed-latest.json           указатель; пишется последним
   Имена содержат хеш содержимого → браузер кэширует их навсегда. */
import { createHash } from 'node:crypto';
import { readFile, writeFile, rename, mkdir, readdir, unlink } from 'node:fs/promises';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import path from 'node:path';
import { existsSync } from 'node:fs';

import { SHIPS_DIR, localName } from '../infoflot/photos.mjs';
import { buildIndex, HINT } from '../../lib/lightspeed/core.mjs';
import { buildCatalog } from '../../lib/lightspeed/catalog.mjs';
import { catalogSeoState, indexNowSettings, submitIndexNow } from './seo-state.mjs';

const gz = promisify(gzip);
const OUT = process.env.LIGHTSPEED_DIR || process.env.LIGHTSPEED_OUT || 'public/assets/data';
const INPUT = process.env.LIGHTSPEED_INPUT || 'data/cruises.json';
const SOURCE = process.env.LIGHTSPEED_SOURCE || 'infoflot';
const sha8 = (s) => createHash('sha256').update(s).digest('hex').slice(0, 8);

async function atomic(file, data) {
  const tmp = `${file}.tmp.${process.pid}`;
  await writeFile(tmp, data);
  await rename(tmp, file);
}

const src = JSON.parse(await readFile(INPUT, 'utf8'));
const cruises = src.cruises.filter((c) => c.start && c.price > 0);
if (!cruises.length) throw new Error('пустой каталог — публиковать нельзя');

const { manifest, shards } = buildCatalog(cruises);

/* Фото теплохода: если файл уже скачан (scripts/infoflot/photos.mjs) - ссылаемся на свой, иначе остаётся адрес Infoflot. */
for (const ship of manifest.dict.ships) {
  if (!ship.photo || SOURCE === 'lavoyage') continue;
  const name = localName(ship.photo);
  if (existsSync(path.join(SHIPS_DIR, name))) ship.photo = `/assets/ships/${name}`;
}

/* Ранг подсказки = число заездов, которые она реально находит. */
const count = (pick) => {
  const m = new Map();
  for (const c of cruises) for (const x of pick(c)) if (x) m.set(x.id, (m.get(x.id) || 0) + 1);
  return m;
};
const byCity = count((c) => [c.cityId && { id: c.cityId }]);
const byShip = count((c) => [c.ship]);
const byRiver = count((c) => c.rivers);
const byPoint = count((c) => c.points);
const items = [
  ...manifest.dict.cities.map((x) => ({ label: x.name, hint: HINT.CITY, id: x.id, rank: byCity.get(x.id) || 0 })),
  ...manifest.dict.rivers.map((x) => ({ label: x.name, hint: HINT.RIVER, id: x.id, rank: byRiver.get(x.id) || 0 })),
  ...manifest.dict.ships.map((x) => ({ label: x.name, hint: HINT.SHIP, id: x.id, rank: byShip.get(x.id) || 0 })),
  ...manifest.dict.points.map((x) => ({ label: x.name, hint: HINT.POINT, id: x.id, rank: byPoint.get(x.id) || 0 })),
].filter((i) => i.rank > 0);

const prices = cruises.map((c) => c.price);
const index = buildIndex(items, { total: cruises.length, price: { min: Math.min(...prices), max: Math.max(...prices) } });
const indexBody = JSON.stringify(index);
const indexSha = sha8(JSON.stringify({ ...index, generated: null }));

/* Манифест получает хеш по шардам: изменился любой — изменился адрес. */
const shardBodies = Object.entries(shards).map(([k, v]) => [k, JSON.stringify(v)]);
const catSha = sha8(shardBodies.map(([, b]) => b).join('') + JSON.stringify(manifest.dict));
manifest.shards = manifest.shards.map((s) => ({ ...s, file: `catalog-${catSha}-${s.key}.json` }));

await mkdir(OUT, { recursive: true });
const files = [
  [`lightspeed-${indexSha}.json`, indexBody],
  [`catalog-${catSha}.json`, JSON.stringify(manifest)],
  ...shardBodies.map(([k, b]) => [`catalog-${catSha}-${k}.json`, b]),
];
for (const [name, data] of files) {
  await atomic(path.join(OUT, name), data);
  await atomic(path.join(OUT, `${name}.gz`), await gz(data, { level: 9 }));
}
const seoFile = path.join(OUT, 'seo-state.json');
const notifications = process.argv.includes('--notify-indexnow') ? indexNowSettings(process.env) : null;
const seo = await catalogSeoState({
  directory: OUT, cruises, observedAt: src.fetchedAt || manifest.generated, collectNotifications: Boolean(notifications),
});
await atomic(seoFile, JSON.stringify(seo));
await atomic(path.join(OUT, 'lightspeed-latest.json'), JSON.stringify({
  v: index.v, indexFile: `lightspeed-${indexSha}.json`, catalogFile: `catalog-${catSha}.json`,
  generated: manifest.generated, total: cruises.length, hints: index.labels.length, source: SOURCE,
}));
if (notifications && seo.pending.length) {
  seo.pending = await submitIndexNow(notifications, seo.pending);
  await atomic(seoFile, JSON.stringify(seo));
}

/* Чистим прежние поколения. */
for (const f of await readdir(OUT)) {
  const m = f.match(/^(?:lightspeed|catalog)-([a-f0-9]{8})/);
  if (m && m[1] !== indexSha && m[1] !== catSha) await unlink(path.join(OUT, f)).catch(() => {});
}

const total = files.reduce((a, [, d]) => a + d.length, 0);
console.log(`круизов: ${cruises.length}, подсказок: ${index.labels.length}, шардов: ${shardBodies.length}, всего ${(total / 1024).toFixed(0)} КБ (индекс ${(indexBody.length / 1024).toFixed(0)} КБ)`);
