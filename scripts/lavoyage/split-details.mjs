#!/usr/bin/env node
/* Разбивает data/lavoyage/details.json на 128 чанков data/lavoyage/details/000.json…
   чтобы сервер читал только нужную карточку, а не весь 56-МБ JSON в память. */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

const DETAILS = process.env.LAVOYAGE_DETAILS_FILE || 'data/lavoyage/details.json';
const OUT = process.env.LAVOYAGE_DETAILS_CHUNKS || path.join(path.dirname(DETAILS), 'details');
const COUNT = 128;

export async function writeDetailChunks(details) {
  await mkdir(OUT, { recursive: true });
  const buckets = Array.from({ length: COUNT }, () => ({}));
  for (const [id, raw] of Object.entries(details)) {
    const n = Number(id);
    const bucket = Number.isFinite(n) ? ((Math.trunc(n) % COUNT) + COUNT) % COUNT : [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % COUNT, 0);
    buckets[bucket][id] = raw;
  }
  for (let i = 0; i < COUNT; i++) {
    const file = path.join(OUT, `${String(i).padStart(3, '0')}.json`);
    const tmp = `${file}.tmp.${process.pid}`;
    await writeFile(tmp, JSON.stringify(buckets[i]));
    await rename(tmp, file);
  }
  return buckets.reduce((n, b) => n + Object.keys(b).length, 0);
}

if (process.argv[1]?.endsWith('split-details.mjs')) {
  const details = JSON.parse(await readFile(DETAILS, 'utf8'));
  const total = await writeDetailChunks(details);
  console.log(`чанков: ${COUNT}, карточек: ${total}, каталог: ${OUT}`);
}
