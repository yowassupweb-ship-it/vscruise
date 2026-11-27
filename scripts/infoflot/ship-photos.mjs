// Настоящие фото и тип судов из Infoflot API (/ships/{id}) в lib/cruises/ship-covers.json: { "<id>": { photo, type } }.
// В каталоге у судна лежит фото МАРШРУТА первого заезда (город, музей), поэтому для страницы флота обложку берём здесь:
// берём files.photo (официальный снимок судна), тип (typeName: «Теплоход», «Ледокол», «Теплоход-пансионат») отсюда же.
// Фото скачиваются в public/assets/ships (как photos.mjs) и подключаются по имени, остальным остаётся ссылка на Infoflot.
// Запуск: node scripts/infoflot/ship-photos.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

import { SHIPS_DIR, localName } from './photos.mjs';

const BASE = 'https://restapi.infoflot.com';

async function loadKey() {
  if (process.env.INFOFLOT_KEY) return process.env.INFOFLOT_KEY;
  for (const f of ['.env.local', '.env']) {
    if (!existsSync(f)) continue;
    const m = (await readFile(f, 'utf8')).match(/^INFOFLOT_KEY=(.+)$/m);
    if (m) return m[1].trim();
  }
  throw new Error('Нет INFOFLOT_KEY');
}

/* Официальное фото судна лежит в files.photo ответа /ships/{id}; галерея photos — это интерьеры (ресепшн, кофейня). */
export const pickCover = (ship) => ship.files?.photo?.path ?? null;

async function download(url, file) {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok || !(res.headers.get('content-type') || '').startsWith('image/')) throw new Error(`HTTP ${res.status}`);
      await writeFile(file, Buffer.from(await res.arrayBuffer()));
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, 1000 * 2 ** i));
    }
  }
  return false;
}

async function main() {
  const key = await loadKey();
  const { cruises } = JSON.parse(await readFile('data/cruises.json', 'utf8'));
  const ids = [...new Set(cruises.map((c) => c.ship?.id).filter(Boolean))];
  /* Прежние обложки остаются, если Infoflot сейчас не ответил по судну: сбой сети не должен стирать фото. */
  const prev = existsSync('lib/cruises/ship-covers.json') ? JSON.parse(await readFile('lib/cruises/ship-covers.json', 'utf8')) : {};
  const out = {};
  const debug = {};
  let next = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (next < ids.length) {
        const id = ids[next++];
        try {
          const res = await fetch(`${BASE}/ships/${id}`, { headers: { 'x-api-key': key }, signal: AbortSignal.timeout(60_000) });
          if (!res.ok) continue;
          const ship = await res.json();
          const url = pickCover(ship);
          out[id] = { photo: url, type: ship.typeName ?? '' };
          debug[id] = `${ship.name} [${ship.typeName}]: ${url ? 'фото есть' : 'ФОТО НЕТ'}`;
        } catch (e) {
          console.warn(`[ship-photos] ${id}: ${e.message}`);
        }
      }
    }),
  );
  for (const id of ids) if (!out[id] && prev[id]) out[id] = prev[id];
  const list = Object.entries(out).filter(([, v]) => v.photo);
  let saved = 0;
  for (const [, { photo: url }] of list) {
    const file = path.join(SHIPS_DIR, localName(url));
    if (existsSync(file) || (await download(url, file))) saved++;
  }
  await writeFile('lib/cruises/ship-covers.json', JSON.stringify(out, null, 1));
  console.log(`[ship-photos] судов ${ids.length}, обложек ${list.length}, файлов на диске ${saved}`);
  if (process.argv.includes('--debug')) console.log(Object.values(debug).slice(0, 60).join('\n'));
}

if (process.argv[1]?.endsWith('ship-photos.mjs')) await main();
