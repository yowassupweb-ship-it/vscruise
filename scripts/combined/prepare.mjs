#!/usr/bin/env node
/* Объединённый каталог для lightspeed: Infoflot (data/cruises.json) + ЛаВояж
   (data/lavoyage/cruises.json). id круизов ЛаВояж сдвигаются на 1 000 000,
   id справочников ЛаВояж — на 1 000 000 000, чтобы не пересечься с Infoflot.
   Каждой записи ставится provider: infoflot | lavoyage. */

import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { countryForCity } from '../../lib/countries.mjs';

const INFO_FILE = process.env.INFOFLOT_CATALOG || 'data/cruises.json';
const LAV_FILE = process.env.LAVOYAGE_CATALOG || 'data/lavoyage/cruises.json';
const OUT_DIR = process.env.COMBINED_OUT_DIR || 'data/combined';
const ID_OFFSET = 1_000_000;
const DICT_OFFSET = 1_000_000_000;

const readJson = async (file, fallback) => {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (e) {
    if (fallback) return fallback;
    throw e;
  }
};

const info = await readJson(INFO_FILE);
const lav = await readJson(LAV_FILE);
const cityKey = (name, country) => `${String(name || '').toLocaleLowerCase('ru').trim()}|${country}`;
const infoCityId = new Map();
const infoCruises = (info.cruises || []).map((c) => {
  const cityCountry = c.cityCountry || countryForCity(c.city);
  if (c.cityId != null && c.city) infoCityId.set(cityKey(c.city, cityCountry), c.cityId);
  return { ...c, provider: 'infoflot', cityCountry };
});
const lavCruises = (lav.cruises || []).map((c) => {
  const cityCountry = c.cityCountry || 'Россия';
  const sharedCity = infoCityId.get(cityKey(c.city, cityCountry));
  return {
    ...c,
    id: Number(c.id) + ID_OFFSET,
    provider: 'lavoyage',
    cityCountry,
    cityId: sharedCity ?? (c.cityId != null ? Number(c.cityId) + DICT_OFFSET : c.cityId),
    ship: c.ship ? { ...c.ship, id: Number(c.ship.id) + DICT_OFFSET } : c.ship,
    rivers: (c.rivers || []).map((r) => ({ ...r, id: Number(r.id) + DICT_OFFSET })),
    points: (c.points || []).map((p) => ({ ...p, id: Number(p.id) + DICT_OFFSET })),
  };
});

const seen = new Set();
const cruises = [];
for (const c of [...infoCruises, ...lavCruises]) {
  if (seen.has(c.id)) continue;
  seen.add(c.id);
  cruises.push(c);
}

await mkdir(OUT_DIR, { recursive: true });
const payload = {
  fetchedAt: new Date().toISOString(),
  source: 'combined',
  counts: { infoflot: infoCruises.length, lavoyage: lavCruises.length, total: cruises.length },
  cruises,
};
const tmp = `${OUT_DIR}/cruises.json.tmp.${process.pid}`;
await writeFile(tmp, JSON.stringify(payload));
await rename(tmp, `${OUT_DIR}/cruises.json`);
console.log(
  `объединено: Infoflot ${infoCruises.length} + ЛаВояж ${lavCruises.length} = ${cruises.length} (id ЛаВояж +${ID_OFFSET})`,
);
