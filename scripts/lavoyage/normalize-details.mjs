#!/usr/bin/env node
/* Пересобирает data/lavoyage/cruises.json из сохранённых сырых карточек
   data/lavoyage/details.json (без запросов к API). Нужно после обновления
   правил нормализации — например, добавления акций. */

import { readFile, writeFile, rename } from 'node:fs/promises';
import { normalize } from './fetch.mjs';
import { writeDetailChunks } from './split-details.mjs';

const DETAILS = process.env.LAVOYAGE_DETAILS_FILE || 'data/lavoyage/details.json';
const OUT = process.env.LAVOYAGE_OUT_DIR || 'data/lavoyage';
const details = JSON.parse(await readFile(DETAILS, 'utf8'));
const cruises = [];
const byType = { sea: 0, river: 0 };
for (const raw of Object.values(details)) {
  const type = raw.type === 'sea' ? 'sea' : 'river';
  const c = normalize(raw, type);
  if (!c || !c.start || !(c.price > 0)) continue;
  cruises.push(c);
  byType[type]++;
}
await writeFile(`${OUT}/cruises.json.tmp`, JSON.stringify({ fetchedAt: new Date().toISOString(), source: 'lavoyage', cruises }));
await rename(`${OUT}/cruises.json.tmp`, `${OUT}/cruises.json`);
const chunks = await writeDetailChunks(details);
console.log(`нормализовано: ${cruises.length} (sea ${byType.sea}, river ${byType.river}), чанков карточек: ${chunks}`);
