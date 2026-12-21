// Подготовка данных перед `next build` (Vercel, Docker, локально).
// 1) нет data/cruises.json или он старше PREBUILD_MAX_AGE_H часов (по умолчанию 6) - качаем из Infoflot (нужен INFOFLOT_KEY);
// 2) собираем индекс подсказок и каталог lightspeed в public/assets/data.
// Без ключа и без данных - понятная ошибка: пустой каталог публиковать нельзя.
import { spawnSync } from 'node:child_process';
import { statSync, existsSync } from 'node:fs';

const MAX_AGE_H = Number(process.env.PREBUILD_MAX_AGE_H ?? 6);
const FILE = 'data/cruises.json';

const ageH = existsSync(FILE) ? (Date.now() - statSync(FILE).mtimeMs) / 3_600_000 : Infinity;
const run = (script) => {
  const r = spawnSync(process.execPath, [script], { stdio: 'inherit', env: process.env });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

if (process.env.CRUISE_SOURCE === 'lavoyage') {
  console.log('[prebuild] источник — ЛаВояж: данные готовит scripts/lavoyage/fetch.mjs, собираем lightspeed');
  run('scripts/lightspeed/build.mjs');
  process.exit(0);
}

if (ageH > MAX_AGE_H) {
  if (process.env.INFOFLOT_KEY || existsSync('.env.local')) {
    console.log(`[prebuild] данные ${Number.isFinite(ageH) ? `старше ${MAX_AGE_H} ч` : 'отсутствуют'} - загружаем из Infoflot`);
    run('scripts/infoflot/fetch.mjs');
    /* Новые суда в выгрузке: без обложки страница флота показала бы заглушку «фото недоступно». */
    run('scripts/infoflot/ship-photos.mjs');
  } else if (!existsSync(FILE)) {
    console.error('[prebuild] нет data/cruises.json и INFOFLOT_KEY - задайте ключ (см. DEPLOY.md)');
    process.exit(1);
  } else {
    console.warn('[prebuild] данные устарели, но INFOFLOT_KEY не задан - используем что есть');
  }
} else {
  console.log(`[prebuild] data/cruises.json свежий (${ageH.toFixed(1)} ч) - загрузку пропускаем`);
}
run('scripts/infoflot/photos.mjs'); // фото теплоходов в public/assets/ships (уже скачанные пропускаются)
run('scripts/lightspeed/build.mjs');
